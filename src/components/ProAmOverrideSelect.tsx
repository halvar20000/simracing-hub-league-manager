"use client";

import { setRegistrationProAmClass } from "@/lib/actions/admin-registrations";

// Same colours as the stream overlays (Andreas, 2026-12-10): PRO red, AM
// green; Auto (no class set yet) stays grey with a dashed border so it can't
// be mistaken for AM.
const COLOR: Record<string, string> = {
  PRO: "border-red-800/60 bg-red-950/50 text-red-200",
  AM: "border-emerald-700/50 bg-emerald-950/40 text-emerald-200",
  AUTO: "border-dashed border-zinc-600 bg-transparent text-zinc-500 italic",
};

export default function ProAmOverrideSelect({
  registrationId,
  value,
  suggested,
}: {
  registrationId: string;
  // current stored value: "PRO" | "AM" | null. Null is "Auto".
  value: "PRO" | "AM" | null;
  // for admin reference; not submitted. Optional — omitted on the roster
  // where there is no algorithm suggestion to show.
  suggested?: "PRO" | "AM" | "UNRANKED";
}) {
  const current = value ?? "AUTO";
  const cls = COLOR[current] ?? COLOR.AUTO;
  return (
    <form action={setRegistrationProAmClass} className="inline-block">
      <input type="hidden" name="registrationId" value={registrationId} />
      <select
        name="value"
        defaultValue={current}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        title={suggested ? `Algorithm suggests: ${suggested}` : undefined}
        className={`rounded border px-2 py-1 text-xs ${cls}`}
      >
        <option value="AUTO">Auto</option>
        <option value="PRO">Pro</option>
        <option value="AM">Am</option>
      </select>
    </form>
  );
}
