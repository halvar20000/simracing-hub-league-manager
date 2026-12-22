/**
 * What CLS keeps about the CAS SimHub plugin and the live pit stops, durably.
 *
 *  - Which drivers connected the plugin (paired, last seen, plugin version):
 *    AppSetting `simhub:user:<userId>`.
 *  - Every live pit stop with tire readings (Race Logger AND plugin), per
 *    hosted race: AppSetting `pitstops:<subsessionId>`. The in-memory store
 *    (live-pit-store.ts) stays the fast path for the live overlay; this copy
 *    survives a redeploy and is read for race summaries / the stream later.
 *
 * AppSetting rows, no schema change (same as the stream calendar / liveries).
 * The pure parts (merge, dedupe, source) are tested in
 * scripts/lm_test_simhub_records.ts.
 */
import { prisma } from "@/lib/prisma";
import type { LivePitStop } from "@/lib/live-pit-store";

export const USER_KEY = "simhub:user:";
export const PITS_KEY = "pitstops:";
/** lastSeen is written at most this often per driver (one DB write). */
export const SEEN_WRITE_EVERY_MS = 5 * 60 * 1000;
/** A stored race keeps at most this many stops (a 24 h race with 60 cars ≈ 600). */
export const MAX_STORED_STOPS = 1500;

export type SimhubUserRecord = {
  pairedAt: string | null;
  lastSeen: string;
  version: string | null;
};

/** "CAS-SimHub-Plugin/0.5.1 …" → "0.5.1", else null (not the plugin). */
export function pluginVersion(userAgent: string | null | undefined): string | null {
  const m = /CAS-SimHub-Plugin\/([0-9][0-9A-Za-z.\-+]{0,30})/.exec(userAgent ?? "");
  return m ? m[1] : null;
}

/** Who sent a live stop: the SimHub plugin or the Race Logger. */
export function pitSource(userAgent: string | null | undefined): "plugin" | "logger" {
  return pluginVersion(userAgent) ? "plugin" : "logger";
}

export function parseUserRecord(v: string | null | undefined): SimhubUserRecord | null {
  if (!v) return null;
  try {
    const o = JSON.parse(v);
    if (!o || typeof o !== "object" || typeof o.lastSeen !== "string") return null;
    return {
      pairedAt: typeof o.pairedAt === "string" ? o.pairedAt : null,
      lastSeen: o.lastSeen,
      version: typeof o.version === "string" ? o.version : null,
    };
  } catch {
    return null;
  }
}

/** The new record, or null when nothing needs writing (seen a moment ago). */
export function nextUserRecord(
  old: SimhubUserRecord | null,
  ev: { paired?: boolean; version?: string | null },
  nowMs: number
): SimhubUserRecord | null {
  const now = new Date(nowMs).toISOString();
  const rec: SimhubUserRecord = {
    pairedAt: ev.paired ? now : old?.pairedAt ?? null,
    lastSeen: now,
    version: ev.version ?? old?.version ?? null,
  };
  if (
    old &&
    !ev.paired &&
    rec.version === old.version &&
    nowMs - Date.parse(old.lastSeen) < SEEN_WRITE_EVERY_MS
  )
    return null;
  return rec;
}

/** Note that the plugin of this driver was paired / talked to CLS. Never throws. */
export async function touchSimhubUser(
  userId: string,
  ev: { paired?: boolean; version?: string | null },
  nowMs: number = Date.now()
): Promise<void> {
  try {
    const key = USER_KEY + userId;
    const row = await prisma.appSetting.findUnique({ where: { key } });
    const rec = nextUserRecord(parseUserRecord(row?.value), ev, nowMs);
    if (!rec) return;
    const value = JSON.stringify(rec);
    await prisma.appSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
  } catch (e) {
    console.error("[simhub] touch user", e);
  }
}

export type SimhubUserRow = SimhubUserRecord & {
  userId: string;
  name: string;
  iracingMemberId: string | null;
};

export async function listSimhubUsers(): Promise<SimhubUserRow[]> {
  const rows = await prisma.appSetting.findMany({ where: { key: { startsWith: USER_KEY } } });
  const recs = rows
    .map((r) => ({ userId: r.key.slice(USER_KEY.length), rec: parseUserRecord(r.value) }))
    .filter((x): x is { userId: string; rec: SimhubUserRecord } => !!x.rec);
  const users = await prisma.user.findMany({
    where: { id: { in: recs.map((r) => r.userId) } },
    select: { id: true, name: true, firstName: true, lastName: true, iracingMemberId: true },
  });
  const byId = new Map(users.map((u) => [u.id, u]));
  return recs
    .map(({ userId, rec }) => {
      const u = byId.get(userId);
      const name = u ? [u.firstName, u.lastName].filter(Boolean).join(" ").trim() || u.name || "?" : "(deleted user)";
      return { ...rec, userId, name, iracingMemberId: u?.iracingMemberId ?? null };
    })
    .sort((a, b) => b.lastSeen.localeCompare(a.lastSeen));
}

// ---------------------------------------------------------------------------
// Stored pit stops
// ---------------------------------------------------------------------------

export type StoredPitStop = Omit<LivePitStop, "id" | "userId"> & { source: "plugin" | "logger" };

export type StoredRace = {
  subsessionId: number;
  track: string | null;
  firstAt: string;
  lastAt: string;
  stops: StoredPitStop[];
};

export function parseStoredRace(v: string | null | undefined): StoredRace | null {
  if (!v) return null;
  try {
    const o = JSON.parse(v);
    return o && typeof o === "object" && Array.isArray(o.stops) ? (o as StoredRace) : null;
  } catch {
    return null;
  }
}

/** Same rule as the live store: one stop of one driver, whoever sent it. */
export function sameStop(a: StoredPitStop, b: StoredPitStop): boolean {
  const who = a.iracingMemberId && b.iracingMemberId ? a.iracingMemberId === b.iracingMemberId : a.driver === b.driver;
  return (
    who &&
    a.sessionNum === b.sessionNum &&
    ((a.stopCount !== null && a.stopCount === b.stopCount && a.source === b.source) ||
      (a.entryLap !== null && a.entryLap === b.entryLap &&
        a.tSession !== null && b.tSession !== null && Math.abs(a.tSession - b.tSession) < 90))
  );
}

/** Put one stop into a race record (a re-send replaces its copy). */
export function mergeStop(old: StoredRace | null, subsessionId: number, stop: StoredPitStop): StoredRace {
  const stops = (old?.stops ?? []).filter((x) => !sameStop(x, stop));
  stops.push(stop);
  stops.sort((a, b) =>
    (a.sessionNum ?? 0) - (b.sessionNum ?? 0) || (a.tSession ?? 0) - (b.tSession ?? 0) || a.receivedAt.localeCompare(b.receivedAt)
  );
  return {
    subsessionId,
    track: old?.track ?? stop.track ?? null,
    firstAt: old?.firstAt ?? stop.receivedAt,
    lastAt: stop.receivedAt,
    stops: stops.slice(-MAX_STORED_STOPS),
  };
}

/** Keep a live stop for good. Stops without a SubSessionID (offline, test
 *  drive) are not kept. Never throws - the live path must not fail on it. */
// Several drivers' stops of one race arrive at the same moment; the read-
// modify-write of the race row runs one after the other (one server process).
const chains = new Map<string, Promise<void>>();
function serial(key: string, job: () => Promise<void>): Promise<void> {
  const next = (chains.get(key) ?? Promise.resolve()).then(job, job);
  chains.set(key, next);
  void next.finally(() => { if (chains.get(key) === next) chains.delete(key); });
  return next;
}

export async function storePitStop(row: LivePitStop, source: "plugin" | "logger"): Promise<void> {
  if (row.subsessionId == null) return;
  const subsessionId = row.subsessionId;
  return serial(PITS_KEY + subsessionId, () => storeNow(row, subsessionId, source));
}

async function storeNow(row: LivePitStop, subsessionId: number, source: "plugin" | "logger"): Promise<void> {
  try {
    const key = PITS_KEY + subsessionId;
    const { id: _id, userId: _userId, ...rest } = row;
    const old = await prisma.appSetting.findUnique({ where: { key } });
    const value = JSON.stringify(mergeStop(parseStoredRace(old?.value), subsessionId, { ...rest, source }));
    await prisma.appSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
  } catch (e) {
    console.error("[pitstops] store", e);
  }
}

export async function loadStoredRace(subsessionId: number): Promise<StoredRace | null> {
  const row = await prisma.appSetting.findUnique({ where: { key: PITS_KEY + subsessionId } });
  return parseStoredRace(row?.value);
}

export type StoredRaceSummary = {
  subsessionId: number;
  track: string | null;
  firstAt: string;
  lastAt: string;
  stops: number;
  drivers: number;
  sessions: string[];
};

export async function listStoredRaces(limit = 50): Promise<StoredRaceSummary[]> {
  const rows = await prisma.appSetting.findMany({
    where: { key: { startsWith: PITS_KEY } },
    orderBy: { updatedAt: "desc" },
    take: limit,
  });
  return rows
    .map((r) => parseStoredRace(r.value))
    .filter((x): x is StoredRace => !!x)
    .map((r) => ({
      subsessionId: r.subsessionId,
      track: r.track,
      firstAt: r.firstAt,
      lastAt: r.lastAt,
      stops: r.stops.length,
      drivers: new Set(r.stops.map((s) => s.iracingMemberId ?? s.driver)).size,
      sessions: [...new Set(r.stops.map((s) => s.sessionName).filter((x): x is string => !!x))],
    }));
}
