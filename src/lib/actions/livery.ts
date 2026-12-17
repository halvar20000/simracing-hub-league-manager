"use server";

import { revalidatePath } from "next/cache";
import { put } from "@vercel/blob";
import { requireAdmin } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import {
  K,
  NAME_RE,
  NT_ID_RE,
  checkDesign,
  getJson,
  jobBusy,
  newWorkerToken,
  seedVariantDesign,
  setJson,
  type CarsInfo,
  type Design,
  type Job,
  type NtVariant,
  type NtVariants,
} from "@/lib/livery";

type Res = { ok: boolean; error?: string };

const PAGE = "/admin/lackierungen";

/** variant id → its record, or null; no id = the team (CTP) design */
async function variantOf(variantId?: string | null): Promise<NtVariant | null | "bad"> {
  if (!variantId) return null;
  if (!NT_ID_RE.test(variantId)) return "bad";
  const v = (await getJson<NtVariants>(K.ntVariants))?.list.find((x) => x.id === variantId);
  return v ?? "bad";
}
const designKey = (v: NtVariant | null) => (v ? K.ntDesign(v.id) : K.design);

/** Save the edited design (colours, colour roles, logo roles) of the team line or a variant. */
export async function saveLiveryDesign(d: Design, variantId?: string | null): Promise<Res> {
  await requireAdmin();
  const v = await variantOf(variantId);
  if (v === "bad") return { ok: false, error: "Variante gibt es nicht (mehr)" };
  const old = await getJson<Design>(designKey(v));
  if (!old) return { ok: false, error: "Noch kein Design vom Bau-Server da" };
  const r = checkDesign(d, old);
  if (!r.design) return { ok: false, error: r.error };
  await setJson(designKey(v), r.design);
  revalidatePath(PAGE);
  return { ok: true };
}

/** Save + queue a build of the given cars (the Unraid worker picks it up). */
export async function startLiveryBuild(d: Design, cars: string[], variantId?: string | null): Promise<Res> {
  const me = await requireAdmin();
  const v = await variantOf(variantId);
  if (v === "bad") return { ok: false, error: "Variante gibt es nicht (mehr)" };
  const saved = await saveLiveryDesign(d, variantId);
  if (!saved.ok) return saved;
  const info = await getJson<CarsInfo>(K.cars);
  // Non-Team: only the Pro/Am (GT3) cars
  const valid = new Set((info?.cars ?? []).filter((c) => !v || c.proam).map((c) => c.key));
  const keys = cars.filter((k) => valid.has(k));
  if (!keys.length) return { ok: false, error: "Kein Auto angehakt" };
  if (jobBusy(await getJson<Job>(K.job))) return { ok: false, error: "Es läuft schon ein Bau" };
  const design = (await getJson<Design>(designKey(v)))!;
  const job: Job = {
    id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    cars: keys,
    design,
    state: "queued",
    log: ["Wartet auf den Bau-Server …"],
    by: [me.firstName, me.lastName].filter(Boolean).join(" ") || me.name || "Admin",
    created: Date.now(),
    ...(v ? { variant: { id: v.id, name: v.name } } : {}),
  };
  await setJson(K.job, job);
  revalidatePath(PAGE);
  return { ok: true };
}

/** Upload a new logo (PNG with transparency) into the library of the edited design. */
export async function uploadLiveryLogo(form: FormData): Promise<Res> {
  await requireAdmin();
  const v = await variantOf(String(form.get("variant") ?? "") || null);
  if (v === "bad") return { ok: false, error: "Variante gibt es nicht (mehr)" };
  const name = String(form.get("name") ?? "").trim();
  const file = form.get("file");
  if (!NAME_RE.test(name)) return { ok: false, error: "Name ungültig (max. 40 Zeichen)" };
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "PNG-Datei wählen" };
  if (file.type !== "image/png") return { ok: false, error: "Nur PNG (mit Transparenz)" };
  if (file.size > 5 * 1024 * 1024) return { ok: false, error: "Höchstens 5 MB" };
  const design = await getJson<Design>(designKey(v));
  if (!design) return { ok: false, error: "Noch kein Design vom Bau-Server da" };
  if (name in design.logos) return { ok: false, error: "Ein Logo mit diesem Namen gibt es schon" };
  const safe = name.replace(/[^\w.-]+/g, "_");
  const blob = await put(`livery/logo/${safe}.${Date.now()}.png`, file, {
    access: "public",
    contentType: "image/png",
    addRandomSuffix: false,
  });
  await setJson(designKey(v), { ...design, logos: { ...design.logos, [name]: blob.url } });
  revalidatePath(PAGE);
  return { ok: true };
}

/**
 * New Non-Team variant. Starts as a copy of `fromId` (another variant) or of the
 * team design, with the team-only sponsor logo swapped out. Returns the new id.
 */
export async function createNtVariant(name: string, fromId?: string | null): Promise<Res & { id?: string }> {
  await requireAdmin();
  const n = name.trim().replace(/\s+/g, " ");
  if (!NAME_RE.test(n) || /^[.\s]|[.\s]$/.test(n)) return { ok: false, error: "Name ungültig (max. 40 Zeichen, z. B. „Blau“)" };
  const list = (await getJson<NtVariants>(K.ntVariants))?.list ?? [];
  if (list.some((x) => x.name.toLowerCase() === n.toLowerCase())) return { ok: false, error: "Diesen Namen gibt es schon" };
  const from = await variantOf(fromId);
  if (from === "bad") return { ok: false, error: "Vorlage gibt es nicht" };
  const base = await getJson<Design>(designKey(from));
  if (!base) return { ok: false, error: "Noch kein Design vom Bau-Server da" };
  const id = Math.random().toString(36).slice(2, 10).padEnd(8, "0");
  await setJson(K.ntDesign(id), from ? structuredClone(base) : seedVariantDesign(base));
  await setJson(K.ntVariants, { list: [...list, { id, name: n, created: Date.now() }] });
  revalidatePath(PAGE);
  return { ok: true, id };
}

/** Remove a variant from CLS (the files already in Google Drive stay). */
export async function deleteNtVariant(id: string): Promise<Res> {
  await requireAdmin();
  const list = (await getJson<NtVariants>(K.ntVariants))?.list ?? [];
  if (!list.some((x) => x.id === id)) return { ok: false, error: "Variante gibt es nicht" };
  const job = await getJson<Job>(K.job);
  if (jobBusy(job) && job?.variant?.id === id) return { ok: false, error: "Diese Variante wird gerade gebaut" };
  await setJson(K.ntVariants, { list: list.filter((x) => x.id !== id) });
  await prisma.appSetting.deleteMany({ where: { key: { in: [K.ntDesign(id), K.ntCars(id)] } } });
  revalidatePath(PAGE);
  return { ok: true };
}

/** New token for the Unraid worker (old one stops working). Shown once. */
export async function makeLiveryWorkerToken(): Promise<{ ok: boolean; token?: string }> {
  await requireAdmin();
  return { ok: true, token: await newWorkerToken() };
}
