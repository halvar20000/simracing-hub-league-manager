/**
 * The driver's own reference laps for the plugin's pedal arrow ("CAS Pedal
 * Arrow"): ONE lap per driver + track + car, dry and wet separately. Setup,
 * fuel and temperature are stored with the lap for display, they never make a
 * second record.
 *
 * AppSetting rows, no schema change:
 *   simlap:<userId>:<track>:<car>:<dry|wet>       the lap (+ `deleted`: lap times the driver deleted,
 *                                                 so that no PC sends such a lap again)
 *   simlap-use:<userId>:<track>:<car>:<dry|wet>   userId of the team mate whose lap is the template
 *   simlap-private:<userId>                       the driver does not share with the team
 *
 * Team area: everybody entered (approved, not retired) with a CAS-Tech
 * Performance / Endurance team in a running season sees the others' laps.
 * The pure parts are tested in scripts/lm_test_simhub_laps.ts.
 */
import { lapTimes } from "@/lib/brake-zones";
import { prisma } from "@/lib/prisma";
import { displayName } from "@/lib/race-logger";
import { canonicalTeamName } from "@/lib/team-grouping";
import { anyTeamMemberWhere, teamIdsOf } from "@/lib/team-members";

export const LAP_KEY = "simlap:";
const PRIVATE_KEY = "simlap-private:";
const USE_KEY = "simlap-use:";
export const MAX_BODY = 600_000; // Nordschleife 24h (25 km at 4 m) ≈ 135 kB
export const MAX_LAPS_PER_USER = 500;

export type LapSlot = { track: string; car: string; wet: boolean };
export type LapMeta = {
  setup: string;
  modified: boolean;
  fuelL: number | null;
  trackC: number | null;
  airC: number | null;
  wetness: number;
  custId: number;
  at: string;
};
export type SimLap = {
  v: 1;
  length: number;
  lapTime: number;
  speed: number[];
  pedal: number[];
  curv: number[];
  time?: number[]; // s since the line at every cell (plugin 0.14+)
  brakeTop?: number; // brake pedal 0..1 that is -1 in `pedal` (plugin 0.13+)
  meta: LapMeta | null;
};

const NAME = /^[a-z0-9_-]{1,80}$/;

export function parseSlot(track: unknown, car: unknown, wet: unknown): LapSlot | null {
  if (typeof track !== "string" || typeof car !== "string" || !NAME.test(track) || !NAME.test(car)) return null;
  if (![true, false, "1", "0"].includes(wet as boolean | string)) return null;
  return { track, car, wet: wet === true || wet === "1" };
}

export function lapKey(userId: string, s: LapSlot): string {
  return `${LAP_KEY}${userId}:${s.track}:${s.car}:${s.wet ? "wet" : "dry"}`;
}

const num = (x: unknown, lo: number, hi: number): number | null =>
  typeof x === "number" && Number.isFinite(x) && x >= lo && x <= hi ? x : null;

function series(x: unknown, n: number, lo: number, hi: number): number[] | null {
  if (!Array.isArray(x) || x.length !== n) return null;
  return x.every((v) => num(v, lo, hi) !== null) ? (x as number[]) : null;
}

function parseMeta(x: unknown): LapMeta | null {
  if (!x || typeof x !== "object") return null;
  const m = x as Record<string, unknown>;
  const at = typeof m.at === "string" && !Number.isNaN(Date.parse(m.at)) ? m.at.slice(0, 40) : "";
  return {
    setup: typeof m.setup === "string" ? m.setup.slice(0, 120) : "",
    modified: m.modified === true,
    fuelL: num(m.fuelL, 0, 500),
    trackC: num(m.trackC, -40, 100),
    airC: num(m.airC, -40, 70),
    wetness: Math.round(num(m.wetness, 0, 7) ?? 0),
    custId: num(m.custId, 0, 1e12) ?? 0,
    at,
  };
}

/** A lap the plugin can drive by, only known fields; null = refused. */
export function parseLap(x: unknown): SimLap | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  const length = num(o.length, 200, 60_000);
  const lapTime = num(o.lapTime, 10, 3600);
  if (o.v !== 1 || length === null || lapTime === null || !Array.isArray(o.speed)) return null;
  const n = o.speed.length;
  if (n < 50 || n > 16_000) return null;
  const speed = series(o.speed, n, 0.01, 150);
  const pedal = series(o.pedal, n, -1, 1);
  const curv = series(o.curv, n, -10, 10);
  if (!speed || !pedal || !curv) return null;
  const t = series(o.time, n, 0, lapTime);
  const time = t && t.every((x, i) => i === 0 || x >= t[i - 1]) ? t : null; // unusable times: the lap is still good
  const brakeTop = num(o.brakeTop, 0.01, 1);
  return { v: 1, length, lapTime, speed, pedal, curv, ...(time ? { time } : {}), ...(brakeTop ? { brakeTop } : {}), meta: parseMeta(o.meta) };
}

export function readLap(value: string | null | undefined): SimLap | null {
  if (!value) return null;
  try {
    return parseLap(JSON.parse(value));
  } catch {
    return null;
  }
}

/** The faster lap stays; a lap of another track length (track rebuilt) replaces the old one. */
export function shouldStore(old: SimLap | null, lap: SimLap): boolean {
  if (!old || Math.abs(old.length / lap.length - 1) > 0.02) return true;
  return lap.lapTime < old.lapTime;
}

const MAX_DELETED = 20;
const sameTime = (a: number, b: number) => Math.abs(a - b) < 0.0006;
export type LapRow = { lap: SimLap | null; deleted: number[] };

export function readRow(value: string | null | undefined): LapRow {
  try {
    const o = value ? JSON.parse(value) : null;
    const d = Array.isArray(o?.deleted) ? o.deleted.filter((x: unknown) => num(x, 0, 3600) !== null) : [];
    return { lap: parseLap(o), deleted: d.slice(-MAX_DELETED) };
  } catch {
    return { lap: null, deleted: [] };
  }
}

export function writeRow(r: LapRow): string {
  return JSON.stringify({ ...(r.lap ?? {}), ...(r.deleted.length ? { deleted: r.deleted } : {}) });
}

/** The row after a new lap, or null when nothing changes. */
export function withLap(r: LapRow, lap: SimLap): LapRow | null {
  if (r.deleted.some((t) => sameTime(t, lap.lapTime)) || !shouldStore(r.lap, lap)) return null;
  return { lap, deleted: r.deleted };
}

/** The row after deleting its lap: the time stays, so no other PC brings the lap back. */
export function withoutLap(r: LapRow): LapRow {
  return { lap: null, deleted: r.lap ? [...r.deleted, r.lap.lapTime].slice(-MAX_DELETED) : r.deleted };
}

async function getRow(key: string) {
  return prisma.appSetting.findUnique({ where: { key } });
}
async function put(key: string, value: string) {
  await prisma.appSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
}

export async function loadRow(userId: string, s: LapSlot): Promise<LapRow> {
  return readRow((await getRow(lapKey(userId, s)))?.value);
}
export async function loadLap(userId: string, s: LapSlot): Promise<SimLap | null> {
  return (await loadRow(userId, s)).lap;
}

/** Returns the lap time CLS holds afterwards, or "full". */
export async function storeLap(
  userId: string,
  s: LapSlot,
  lap: SimLap
): Promise<{ stored: boolean; lapTime: number | null } | "full"> {
  const key = lapKey(userId, s);
  const row = await getRow(key);
  const old = readRow(row?.value);
  const next = withLap(old, lap);
  if (!next) return { stored: false, lapTime: old.lap?.lapTime ?? null };
  if (!row && (await prisma.appSetting.count({ where: { key: { startsWith: `${LAP_KEY}${userId}:` } } })) >= MAX_LAPS_PER_USER)
    return "full";
  await put(key, writeRow(next));
  return { stored: true, lapTime: lap.lapTime };
}

export async function deleteLap(userId: string, s: LapSlot): Promise<void> {
  const key = lapKey(userId, s);
  const row = await getRow(key);
  if (row) await put(key, writeRow(withoutLap(readRow(row.value))));
}

// ---- lists (without the 1000s of samples) ---------------------------------

export type LapInfo = { userId: string; slot: LapSlot; lapTime: number; length: number; meta: LapMeta | null };

export function parseLapInfo(key: string, value: string): LapInfo | null {
  const [p, userId, track, car, cond] = key.split(":");
  const slot = parseSlot(track, car, cond === "wet");
  if (p + ":" !== LAP_KEY || !userId || !slot) return null;
  try {
    const o = JSON.parse(value);
    const lapTime = num(o?.lapTime, 10, 3600);
    if (lapTime === null) return null; // deleted
    return { userId, slot, lapTime, length: num(o.length, 200, 60_000) ?? 0, meta: parseMeta(o.meta) };
  } catch {
    return null;
  }
}

/** All stored laps of one driver, or of everybody (userId null). */
export async function listLaps(userId: string | null): Promise<LapInfo[]> {
  const prefix = userId ? `${LAP_KEY}${userId}:` : LAP_KEY;
  const rows = await prisma.$queryRaw<{ key: string; value: string }[]>`
    SELECT "key", ("value"::jsonb - 'speed' - 'pedal' - 'curv' - 'time')::text AS "value"
    FROM "AppSetting" WHERE starts_with("key", ${prefix})`;
  return rows
    .map((r) => parseLapInfo(r.key, r.value))
    .filter((x): x is LapInfo => !!x)
    .sort((a, b) => a.slot.track.localeCompare(b.slot.track) || a.slot.car.localeCompare(b.slot.car) || Number(a.slot.wet) - Number(b.slot.wet) || a.lapTime - b.lapTime);
}

// ---- team -----------------------------------------------------------------

export const LAP_TEAMS = ["CAS-Tech Performance", "CAS-Tech Endurance"];
export type TeamMate = { userId: string; name: string; teams: string[] };

/** Drivers entered with one of our teams (home or extra team) in a running season. */
export async function lapTeam(): Promise<Map<string, TeamMate>> {
  const teams = await prisma.team.findMany({
    where: {
      name: { startsWith: "cas", mode: "insensitive" },
      season: { status: { in: ["OPEN_REGISTRATION", "ACTIVE", "PAUSED"] } },
    },
    select: { id: true, name: true },
  });
  const ours = new Map(teams.filter((t) => LAP_TEAMS.includes(canonicalTeamName(t.name))).map((t) => [t.id, canonicalTeamName(t.name)]));
  const out = new Map<string, TeamMate>();
  if (!ours.size) return out;
  const regs = await prisma.registration.findMany({
    where: { status: "APPROVED", retiredAt: null, excludedAt: null, ...anyTeamMemberWhere([...ours.keys()]) },
    select: {
      teamId: true,
      extraTeams: { select: { teamId: true } },
      user: { select: { id: true, name: true, firstName: true, lastName: true, isActive: true } },
    },
  });
  for (const r of regs) {
    if (!r.user.isActive) continue;
    const m = out.get(r.user.id) ?? { userId: r.user.id, name: displayName(r.user), teams: [] };
    for (const id of teamIdsOf(r)) {
      const t = ours.get(id);
      if (t && !m.teams.includes(t)) m.teams.push(t);
    }
    out.set(r.user.id, m);
  }
  return out;
}

export async function privateDrivers(): Promise<Set<string>> {
  const rows = await prisma.appSetting.findMany({ where: { key: { startsWith: PRIVATE_KEY } }, select: { key: true } });
  return new Set(rows.map((r) => r.key.slice(PRIVATE_KEY.length)));
}
export async function setShared(userId: string, shared: boolean): Promise<void> {
  if (shared) await prisma.appSetting.deleteMany({ where: { key: PRIVATE_KEY + userId } });
  else await put(PRIVATE_KEY + userId, "1");
}

/** May `me` see the laps of `owner`? Both in the team, owner shares. */
export async function mateOf(me: string, owner: string): Promise<TeamMate | null> {
  const team = await lapTeam();
  const mate = team.get(owner);
  if (!mate || !team.has(me)) return null;
  return (await prisma.appSetting.findUnique({ where: { key: PRIVATE_KEY + owner } })) ? null : mate;
}

// ---- template (a team mate's lap instead of my own) -------------------------

const templateKey = (userId: string, s: LapSlot) => lapKey(userId, s).replace(LAP_KEY, USE_KEY);

export async function setTemplate(userId: string, s: LapSlot, owner: string | null): Promise<void> {
  if (owner) await put(templateKey(userId, s), owner);
  else await prisma.appSetting.deleteMany({ where: { key: templateKey(userId, s) } });
}

/** slot key (`track:car:dry`) → owner id of the driver's chosen templates. */
export async function listTemplates(userId: string): Promise<Map<string, string>> {
  const p = `${USE_KEY}${userId}:`;
  const rows = await prisma.appSetting.findMany({ where: { key: { startsWith: p } } });
  return new Map(rows.map((r) => [r.key.slice(p.length), r.value]));
}
export const slotKey = (s: LapSlot) => `${s.track}:${s.car}:${s.wet ? "wet" : "dry"}`;

export type Template = { id: string; name: string; lapTime: number; lap?: SimLap };

/** The template for the plugin; the samples only when it does not have them yet (`have` = id). Always the
 *  owner's CURRENT best; checked on every read, so leaving the team or stopping to share ends it. */
export async function loadTemplate(userId: string, s: LapSlot, have: string | null): Promise<Template | null> {
  const owner = (await prisma.appSetting.findUnique({ where: { key: templateKey(userId, s) } }))?.value;
  if (!owner) return null;
  const mate = await mateOf(userId, owner);
  const lap = mate && (await loadLap(owner, s));
  if (!mate || !lap) return null;
  const id = `${owner}-${lap.lapTime.toFixed(4)}`;
  return { id, name: mate.name, lapTime: lap.lapTime, ...(have === id ? {} : { lap }) };
}

// ---- comparing two laps (chart) ---------------------------------------------

/** Lap resampled for the chart: km/h, pedal %, and seconds since the line. */
export function lapSeries(lap: SimLap, points = 600): { speed: number[]; pedal: number[]; t: number[] } {
  const n = lap.speed.length;
  const cum = lapTimes(lap);
  const at = (a: number[], x: number) => {
    const i = Math.min(a.length - 2, Math.floor(x));
    return a[i] + (a[i + 1] - a[i]) * (x - i);
  };
  const speed: number[] = [], pedal: number[] = [], t: number[] = [];
  for (let i = 0; i <= points; i++) {
    const x = (i / points) * n;
    speed.push(Math.round(at(lap.speed, Math.min(x, n - 1)) * 36) / 10);
    pedal.push(Math.round(at(lap.pedal, Math.min(x, n - 1)) * 100));
    t.push(Math.round(at(cum, x) * 1000) / 1000);
  }
  return { speed, pedal, t };
}
