import { GRID_RULES, MAX_RACES, splitText, type EventFormat } from "@/lib/event-format";

const INPUT =
  "w-full rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-sm text-zinc-100 focus:border-orange-500 focus:outline-none";

function Num({ name, label, value, hint }: { name: string; label: string; value?: number | null; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs text-zinc-400">{label}</span>
      <input name={name} type="number" min={1} defaultValue={value ?? ""} placeholder={hint} className={INPUT} />
    </label>
  );
}

/** The event-format inputs (names ef_*), read by eventFormatFromForm. */
export function EventFormatFields({ value }: { value: EventFormat | null }) {
  const races = value?.races ?? [];
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <label className="block">
          <span className="mb-1 block text-xs text-zinc-400">Session start (local)</span>
          <input name="ef_sessionStart" type="time" defaultValue={value?.sessionStart ?? ""} className={INPUT} />
        </label>
        <Num name="ef_practiceMin" label="Practice (min)" value={value?.practiceMin} />
        <Num name="ef_warmupMin" label="Warm-up (min)" value={value?.warmupMin} />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Num name="ef_qualiMin" label="Qualifying (min)" value={value?.quali?.minutes} />
        <label className="block">
          <span className="mb-1 block text-xs text-zinc-400">Qualifying type</span>
          <select name="ef_qualiType" defaultValue={value?.quali?.type ?? "lone"} className={INPUT}>
            <option value="lone">Lone</option>
            <option value="open">Open</option>
          </select>
        </label>
        <label className="col-span-2 block">
          <span className="mb-1 block text-xs text-zinc-400">Qualifying split (optional)</span>
          <input name="ef_qualiSplit" defaultValue={splitText(value)} placeholder="AM 15, PRO 15" className={INPUT} />
        </label>
      </div>
      <div className="space-y-2">
        <span className="block text-xs text-zinc-400">Races (leave a row empty for fewer races)</span>
        {Array.from({ length: MAX_RACES }, (_, k) => {
          const r = races[k];
          const i = k + 1;
          return (
            <div key={i} className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              <input name={`ef_race${i}_name`} defaultValue={r?.name ?? ""} placeholder={`Race ${i}`} className={INPUT} />
              <input name={`ef_race${i}_minutes`} type="number" min={1} defaultValue={r?.minutes ?? ""} placeholder="min" className={INPUT} />
              <input name={`ef_race${i}_laps`} type="number" min={1} defaultValue={r?.laps ?? ""} placeholder="laps" className={INPUT} />
              <select name={`ef_race${i}_grid`} defaultValue={r?.grid ?? "quali"} className={INPUT}>
                {GRID_RULES.map((g) => (
                  <option key={g.value} value={g.value}>{g.label}</option>
                ))}
              </select>
              <input name={`ef_race${i}_invert`} type="number" min={1} defaultValue={r?.invertTop ?? ""} placeholder="top N reversed" className={INPUT} />
            </div>
          );
        })}
      </div>
      <label className="block">
        <span className="mb-1 block text-xs text-zinc-400">Notes (optional)</span>
        <input name="ef_notes" defaultValue={value?.notes ?? ""} className={INPUT} />
      </label>
    </div>
  );
}
