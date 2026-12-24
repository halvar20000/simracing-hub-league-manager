/**
 * Event format ("Fahrplan") of a race evening: session start, practice,
 * qualifying (length, lone / open, a split like "AM 15 · PRO 15"), warm-up
 * and the races (length, grid rule). Stored as JSON on the SEASON (applies to
 * every round) and optionally on a ROUND (replaces the season's for that
 * round). Served by /api/overlay/round-info so the stream tools (launcher
 * wizard, AI show, commentary) know the evening's plan — Thomas 2026-12-23.
 *
 * Pure: no Prisma here, so client and tests can import it.
 */

export type QualiType = "lone" | "open";
export type GridRule = "quali" | "quali_invert" | "previous" | "previous_invert";

export interface EventFormatRace {
  name: string;
  minutes: number | null;
  laps: number | null;
  grid: GridRule;
  /** only for *_invert: how many places are reversed */
  invertTop: number | null;
}

export interface EventFormat {
  /** iRacing session start, "HH:MM", local time (Europe/Berlin) */
  sessionStart: string | null;
  practiceMin: number | null;
  quali: { minutes: number | null; type: QualiType; split: { label: string; minutes: number }[] } | null;
  warmupMin: number | null;
  races: EventFormatRace[];
  notes: string | null;
}

export const GRID_RULES: { value: GridRule; label: string }[] = [
  { value: "quali", label: "Qualifying result" },
  { value: "quali_invert", label: "Qualifying, top N reversed" },
  { value: "previous", label: "Result of the previous race" },
  { value: "previous_invert", label: "Previous race, top N reversed" },
];

export const MAX_RACES = 4;

function int(v: unknown, max = 1000): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : parseInt(String(v).trim(), 10);
  return Number.isFinite(n) && n > 0 && n <= max ? Math.round(n) : null;
}

function str(v: unknown, max: number): string | null {
  const s = typeof v === "string" ? v.trim() : "";
  return s ? s.slice(0, max) : null;
}

function time(v: unknown): string | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(v ?? "").trim());
  if (!m) return null;
  const h = +m[1], mi = +m[2];
  return h < 24 && mi < 60 ? `${String(h).padStart(2, "0")}:${m[2]}` : null;
}

const GRIDS = new Set<GridRule>(["quali", "quali_invert", "previous", "previous_invert"]);

/** "AM 15, PRO 15" / "AM 15 · PRO 15" -> [{AM,15},{PRO,15}] */
export function parseSplit(text: unknown): { label: string; minutes: number }[] {
  return String(text ?? "")
    .split(/[,;·\/]+/)
    .map((p) => /^\s*(.+?)\s+(\d{1,3})\s*(?:min)?\s*$/i.exec(p))
    .filter((m): m is RegExpExecArray => !!m && int(m[2], 300) !== null)
    .slice(0, 4)
    .map((m) => ({ label: m[1].trim().slice(0, 20), minutes: int(m[2], 300)! }));
}

export function splitText(f: EventFormat | null): string {
  return (f?.quali?.split ?? []).map((s) => `${s.label} ${s.minutes}`).join(", ");
}

/** Anything stored / posted -> a clean format, or null when nothing is set. */
export function normalizeEventFormat(raw: unknown): EventFormat | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const q = (r.quali && typeof r.quali === "object" ? r.quali : null) as Record<string, unknown> | null;
  const quali =
    q && (int(q.minutes, 300) !== null || (Array.isArray(q.split) && q.split.length))
      ? {
          minutes: int(q.minutes, 300),
          type: (q.type === "open" ? "open" : "lone") as QualiType,
          split: Array.isArray(q.split)
            ? q.split
                .map((s) => s as Record<string, unknown>)
                .filter((s) => str(s?.label, 20) && int(s?.minutes, 300))
                .slice(0, 4)
                .map((s) => ({ label: str(s.label, 20)!, minutes: int(s.minutes, 300)! }))
            : parseSplit(q.split),
        }
      : null;
  const races = (Array.isArray(r.races) ? r.races : [])
    .map((x) => x as Record<string, unknown>)
    .filter((x) => x && (str(x.name, 40) || int(x.minutes, 1440) || int(x.laps, 2000)))
    .slice(0, MAX_RACES)
    .map((x, i) => {
      const grid = GRIDS.has(x.grid as GridRule) ? (x.grid as GridRule) : "quali";
      return {
        name: str(x.name, 40) ?? `Race ${i + 1}`,
        minutes: int(x.minutes, 1440),
        laps: int(x.laps, 2000),
        grid,
        invertTop: grid.endsWith("_invert") ? int(x.invertTop, 100) : null,
      };
    });
  const f: EventFormat = {
    sessionStart: time(r.sessionStart),
    practiceMin: int(r.practiceMin, 600),
    quali,
    warmupMin: int(r.warmupMin, 120),
    races,
    notes: str(r.notes, 500),
  };
  const empty = !f.sessionStart && !f.practiceMin && !f.quali && !f.warmupMin && !f.races.length && !f.notes;
  return empty ? null : f;
}

/** The admin form (fields of EventFormatFields) -> format, null = cleared. */
export function eventFormatFromForm(fd: FormData): EventFormat | null {
  const races = [];
  for (let i = 1; i <= MAX_RACES; i++) {
    races.push({
      name: fd.get(`ef_race${i}_name`),
      minutes: fd.get(`ef_race${i}_minutes`),
      laps: fd.get(`ef_race${i}_laps`),
      grid: fd.get(`ef_race${i}_grid`),
      invertTop: fd.get(`ef_race${i}_invert`),
    });
  }
  return normalizeEventFormat({
    sessionStart: fd.get("ef_sessionStart"),
    practiceMin: fd.get("ef_practiceMin"),
    quali: { minutes: fd.get("ef_qualiMin"), type: fd.get("ef_qualiType"), split: fd.get("ef_qualiSplit") },
    warmupMin: fd.get("ef_warmupMin"),
    races,
    notes: fd.get("ef_notes"),
  });
}

/** Round override first, else the season's. */
export function effectiveEventFormat(
  roundJson: unknown,
  seasonJson: unknown
): { format: EventFormat | null; source: "round" | "season" | null } {
  const r = normalizeEventFormat(roundJson);
  if (r) return { format: r, source: "round" };
  const s = normalizeEventFormat(seasonJson);
  return s ? { format: s, source: "season" } : { format: null, source: null };
}

function gridText(r: EventFormatRace): string {
  switch (r.grid) {
    case "quali_invert":
      return `quali, top ${r.invertTop ?? "?"} reversed`;
    case "previous":
      return "previous race result";
    case "previous_invert":
      return `previous race, top ${r.invertTop ?? "?"} reversed`;
    default:
      return "quali";
  }
}

/** One line for the admin pages. */
export function summarizeEventFormat(f: EventFormat | null): string {
  if (!f) return "not set";
  const parts: string[] = [];
  if (f.sessionStart) parts.push(`start ${f.sessionStart}`);
  if (f.practiceMin) parts.push(`${f.practiceMin} min practice`);
  if (f.quali) {
    const split = f.quali.split.length ? ` (${splitText(f)})` : "";
    parts.push(`${f.quali.minutes ? `${f.quali.minutes} min ` : ""}${f.quali.type} quali${split}`);
  }
  if (f.warmupMin) parts.push(`${f.warmupMin} min warm-up`);
  for (const r of f.races) {
    const len = r.minutes ? `${r.minutes} min` : r.laps ? `${r.laps} laps` : "";
    parts.push(`${r.name}${len ? ` ${len}` : ""} (grid: ${gridText(r)})`);
  }
  return parts.join(" · ") || "not set";
}
