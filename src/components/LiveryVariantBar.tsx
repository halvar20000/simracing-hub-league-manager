"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createNtVariant, deleteNtVariant } from "@/lib/actions/livery";
import type { NtVariant } from "@/lib/livery";

const btn = "rounded-md border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-sm hover:bg-zinc-700 disabled:opacity-50";
const input = "rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-sm";

/** Non-Team variants: pick one, add one (copy of the team design or of a variant), remove one. */
export default function LiveryVariantBar({
  variants,
  current,
  hasTeamDesign,
}: {
  variants: NtVariant[];
  current: string | null;
  hasTeamDesign: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [name, setName] = useState("");
  const [from, setFrom] = useState<string>(current ?? "");
  const [msg, setMsg] = useState<{ text: string; err?: boolean } | null>(null);
  const cur = variants.find((v) => v.id === current);

  const create = () =>
    start(async () => {
      const r = await createNtVariant(name, from || null);
      if (!r.ok || !r.id) return setMsg({ text: r.error ?? "Fehler", err: true });
      setName("");
      setMsg(null);
      router.push(`/admin/lackierungen?linie=nonteam&v=${r.id}`);
    });
  const remove = () =>
    start(async () => {
      if (!cur || !confirm(`Variante „${cur.name}“ aus CLS löschen? Die Dateien in Google Drive bleiben.`)) return;
      const r = await deleteNtVariant(cur.id);
      if (!r.ok) return setMsg({ text: r.error ?? "Fehler", err: true });
      router.push("/admin/lackierungen?linie=nonteam");
    });

  return (
    <section className="space-y-3 rounded-lg border border-zinc-800 bg-zinc-900/60 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold">Varianten:</span>
        {variants.length === 0 && <span className="text-sm text-zinc-500">noch keine</span>}
        {variants.map((v) => (
          <Link
            key={v.id}
            href={`/admin/lackierungen?linie=nonteam&v=${v.id}`}
            className={`rounded-md px-3 py-1 text-sm ${v.id === current ? "bg-[#ff6b35] font-semibold text-zinc-950" : "tab-off"}`}
          >
            {v.name}
          </Link>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input className={input} placeholder="Neue Variante, z. B. Blau" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
        <select className={input} value={from} onChange={(e) => setFrom(e.target.value)}>
          <option value="">Vorlage: Team-Design (ohne CAS TECH)</option>
          {variants.map((v) => (
            <option key={v.id} value={v.id}>
              Vorlage: {v.name}
            </option>
          ))}
        </select>
        <button className={btn} disabled={pending || !name.trim() || !hasTeamDesign} onClick={create}>
          + Variante anlegen
        </button>
        {msg && <span className={`text-sm ${msg.err ? "text-red-400" : "text-emerald-400"}`}>{msg.text}</span>}
      </div>
      <p className="text-xs text-zinc-500">
        Der Name steht im Dateinamen („BMW M4 GT3 - <i>Name</i> - Pro.tga“) und ist der Drive-Ordner – kurz halten, später
        nicht änderbar.
      </p>
      {cur && (
        <details className="text-sm">
          <summary className="cursor-pointer text-red-400">Danger zone</summary>
          <button className={`${btn} mt-2 border-red-800 text-red-300`} disabled={pending} onClick={remove}>
            Variante „{cur.name}“ löschen
          </button>
        </details>
      )}
    </section>
  );
}
