"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-helpers";
import {
  DEFAULT_REREG_REMINDER_TEXT,
  DEFAULT_REREG_TEXT,
  saveReregConfig,
  sendReregTestDm,
} from "@/lib/reregister-dm";

const clampInt = (raw: FormDataEntryValue | null, min: number, max: number, dflt: number) => {
  const n = parseInt(String(raw ?? ""), 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : dflt;
};

export async function saveReregConfigAction(slug: string, formData: FormData): Promise<void> {
  await requireAdmin();
  const league = await prisma.league.findUnique({ where: { slug }, select: { id: true } });
  if (!league) redirect("/admin/leagues");
  const text = String(formData.get("text") ?? "").trim();
  const reminderText = String(formData.get("reminderText") ?? "").trim();
  await saveReregConfig(league.id, {
    enabled: formData.get("enabled") === "on",
    delayDays: clampInt(formData.get("delayDays"), 0, 60, 7),
    reminderDaysBefore: clampInt(formData.get("reminderDaysBefore"), 0, 30, 3),
    text: text || DEFAULT_REREG_TEXT,
    reminderText: reminderText || DEFAULT_REREG_REMINDER_TEXT,
  });
  revalidatePath(`/admin/leagues/${slug}/reregister`);
  redirect(`/admin/leagues/${slug}/reregister?saved=1`);
}

export async function sendReregTestAction(slug: string, formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const league = await prisma.league.findUnique({ where: { slug }, select: { id: true } });
  if (!league) redirect("/admin/leagues");
  const kind = formData.get("kind") === "reminder" ? "reminder" : "first";
  const err = await sendReregTestDm(league.id, admin.id, kind);
  redirect(
    `/admin/leagues/${slug}/reregister?test=${err ? encodeURIComponent(err) : "ok"}`
  );
}
