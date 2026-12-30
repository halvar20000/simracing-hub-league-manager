/**
 * CAS Rating (CR) — one number 0-100 per driver across all CAS leagues.
 * Regulation agreed 2026-11-12, see /cas-rating:
 *
 *   CR = 70 % performance + 30 % attendance, always over the last 10 races.
 *
 *   Race points (max 100): place 60 (winner 60, last 0, linear; DNF/DSQ 0)
 *   + clean 40 (minus 4 per incident per 10 laps, floor 0)
 *   - steward penalty category 1/2/3 = 5/10/20 in that race.
 *   DNS = no race. Not racing never costs anything (no no-show deduction,
 *   since 2026-11-16) — like iRating, the CR only moves when you race.
 *
 *   Performance = average race points of the last 10 races; missing races
 *   up to 10 count as 50.
 *   Attendance  = from all races driven (any counting league) + races
 *   streamed on the official CAS stream, ever: 100 % − 50 % × 0.2^(n/20)
 *   (50 % at the start, 90 % after 20, 98 % after 40; every race adds a
 *   little less, never a cap, never a drop).
 *
 * Pure module: no DB, no React. Data comes from src/lib/cas-rating-data.ts.
 */

export const CR_WINDOW = 10;
export const CR_START = 50;
export const CR_PLACE_MAX = 60;
export const CR_CLEAN_MAX = 40;
/** Clean points lost per incident per 10 laps. */
export const CR_CLEAN_PER_INCIDENT = 4;
export const CR_PENALTY_BY_LEVEL: Record<number, number> = { 1: 5, 2: 10, 3: 20 };
export const CR_W_PERFORMANCE = 0.7;
export const CR_W_ATTENDANCE = 0.3;
/** Attendance curve (2026-11-16): 100 % − 50 % × 0.2^(races / 20) —
 *  50 % at the start, 90 % after 20 races, ~100 % after 60. No cap. */
export const CR_ATT_RACES_FOR_90 = 20;
export function attendanceFor(races: number): number {
  return 100 - 50 * Math.pow(0.2, Math.max(0, races) / CR_ATT_RACES_FOR_90);
}

/** One race held in a counting league. A two-race round is two races. */
export type CrRace = {
  key: string; // `${roundId}:${raceNumber}`
  roundId: string;
  raceNumber: number;
  roundNumber: number;
  raceCount: number; // races in this round (1 or 2)
  leagueSlug: string;
  leagueName: string;
  seasonId: string;
  at: Date;
  /** Fun League: open league, no duty to race every round. */
  open: boolean;
};

/** A driver's result in one race (DNS results are never passed in). */
export type CrResult = {
  raceKey: string;
  userId: string;
  position: number; // rank in the field the place points come from
  fieldSize: number;
  status: "CLASSIFIED" | "DNF" | "DSQ";
  incidents: number;
  laps: number;
  /** Penalty points of this race (positive number, deducted). */
  penalty: number;
};

/** Points taken off outside a race entry: a steward penalty in a race the
 *  driver has no result for. ("no-show" is no longer produced, 2026-11-16.) */
export type CrAdjustment = {
  userId: string;
  raceKey: string;
  at: Date;
  points: number; // positive, deducted
  reason: "no-show" | "penalty";
};

/** A season registration that makes the driver "registered" in a league. */
export type CrRegistration = {
  userId: string;
  leagueSlug: string;
  seasonId: string;
  from: Date;
  /** Withdrawn / retired / excluded: races after this do not count. */
  until: Date | null;
  /** Season completed: the league drops out after its last race. */
  seasonEndsAt: Date | null;
};

export type CrStream = { userId: string; raceKey: string };

/** A round streamed on the official CAS stream without driving it. */
export type CrStreamEntry = {
  race: CrRace; // first streamed race of the round
  races: number; // streamed races in the round (two-race rounds: 2)
  /** CR this stream added at that moment (attendance only). */
  gain: number;
};

export type CrInput = {
  races: CrRace[];
  results: CrResult[];
  adjustments: CrAdjustment[];
  registrations: CrRegistration[];
  streams: CrStream[];
};

export type CrRaceEntry = {
  race: CrRace;
  position: number;
  fieldSize: number;
  status: CrResult["status"];
  incidents: number;
  laps: number;
  place: number;
  clean: number;
  penalty: number;
  total: number;
};

export type CrRating = {
  userId: string;
  rating: number;
  performance: number;
  attendance: number; // 0-100
  /** Real races in the performance window (the rest are 50s). */
  windowRaces: CrRaceEntry[];
  adjustments: CrAdjustment[];
  /** Races counting for attendance (driven + streamed), all of them. */
  attendanceRaces: number;
  drivenCount: number;
  /** Races streamed on the official CAS stream without driving them. */
  streamedCount: number;
  /** All counted races ever (for the licence card). */
  raceCount: number;
  leagueSlugs: string[];
  leagueNames: string[];
};

export function placePoints(position: number, fieldSize: number, status: CrResult["status"]): number {
  if (status !== "CLASSIFIED") return 0;
  if (fieldSize <= 1) return CR_PLACE_MAX;
  const p = Math.min(Math.max(position, 1), fieldSize);
  return (CR_PLACE_MAX * (fieldSize - p)) / (fieldSize - 1);
}

export function cleanPoints(incidents: number, laps: number): number {
  const per10 = (incidents * 10) / Math.max(laps, 1);
  return Math.max(0, CR_CLEAN_MAX - CR_CLEAN_PER_INCIDENT * per10);
}

export function penaltyForLevel(level: number | null | undefined): number {
  return level == null ? 0 : CR_PENALTY_BY_LEVEL[level] ?? 0;
}

export const round1 = (v: number) => Math.round(v * 10) / 10;

const byAtDesc = <T extends { at: Date }>(a: T, b: T) => b.at.getTime() - a.at.getTime();

/** Indexes the input once; `rate()` then answers per driver and date. */
export function buildCasRating(input: CrInput) {
  const raceByKey = new Map(input.races.map((r) => [r.key, r]));
  const races = [...input.races].sort(byAtDesc);

  const group = <T extends { userId: string }>(rows: T[]) => {
    const m = new Map<string, T[]>();
    for (const r of rows) {
      const list = m.get(r.userId);
      if (list) list.push(r);
      else m.set(r.userId, [r]);
    }
    return m;
  };
  const resultsByUser = group(input.results);
  const adjByUser = group(input.adjustments);
  const regsByUser = group(input.registrations);
  const streamsByUser = group(input.streams);

  function entriesOf(userId: string, asOf: Date): CrRaceEntry[] {
    const out: CrRaceEntry[] = [];
    for (const r of resultsByUser.get(userId) ?? []) {
      const race = raceByKey.get(r.raceKey);
      if (!race || race.at > asOf) continue;
      const place = placePoints(r.position, r.fieldSize, r.status);
      const clean = cleanPoints(r.incidents, r.laps);
      out.push({
        race,
        position: r.position,
        fieldSize: r.fieldSize,
        status: r.status,
        incidents: r.incidents,
        laps: r.laps,
        place,
        clean,
        penalty: r.penalty,
        total: place + clean - r.penalty,
      });
    }
    return out.sort((a, b) => b.race.at.getTime() - a.race.at.getTime() || b.race.raceNumber - a.race.raceNumber);
  }

  function rate(userId: string, asOf: Date = new Date()): CrRating {
    const entries = entriesOf(userId, asOf);
    const window = entries.slice(0, CR_WINDOW);

    // A deduction outside a race counts while it is newer than the oldest race
    // in the window (always, while the window is not full yet).
    const oldest = window.length >= CR_WINDOW ? window[window.length - 1].race.at : null;
    const adjustments = (adjByUser.get(userId) ?? [])
      .filter((a) => a.at <= asOf && (!oldest || a.at >= oldest))
      .sort(byAtDesc);
    const perfSum =
      window.reduce((s, e) => s + e.total, 0) +
      CR_START * (CR_WINDOW - window.length) -
      adjustments.reduce((s, a) => s + a.points, 0);
    const performance = perfSum / CR_WINDOW;

    // ---- attendance --------------------------------------------------------
    // Only what the driver DID counts (rule change 2026-11-16, Thomas +
    // Andreas): every race driven, in any counting league (Fun League and
    // fill-in drives included), and every race streamed on the official CAS
    // stream. Missing a race changes nothing. Every race closes part of the
    // gap to 100 % (attendanceFor), so regulars stay ahead for years.
    const driven = new Set(entries.map((e) => e.race.key));
    const streamed = new Set(
      (streamsByUser.get(userId) ?? [])
        .filter((s) => (raceByKey.get(s.raceKey)?.at ?? asOf) <= asOf && !driven.has(s.raceKey))
        .map((s) => s.raceKey)
    );
    const attendanceRaces = driven.size + streamed.size;
    const attendance = attendanceFor(attendanceRaces);
    const rating = Math.min(100, Math.max(0, CR_W_PERFORMANCE * performance + CR_W_ATTENDANCE * attendance));

    return {
      userId,
      rating,
      performance,
      attendance,
      windowRaces: window,
      adjustments,
      attendanceRaces,
      drivenCount: driven.size,
      streamedCount: streamed.size,
      raceCount: entries.length,
      leagueSlugs: [...new Set(entries.map((e) => e.race.leagueSlug))],
      leagueNames: [...new Set(entries.map((e) => e.race.leagueName))],
    };
  }

  /** CR after each counting race date, oldest first (the curve). */
  function history(userId: string, asOf: Date = new Date()): { at: Date; rating: number }[] {
    const dates = [...new Set(races.filter((r) => r.at <= asOf).map((r) => r.at.getTime()))].sort((a, b) => a - b);
    const points = dates.map((t) => ({ at: new Date(t), rating: rate(userId, new Date(t)).rating }));
    // Drop the flat 50 lead-in before the driver's rating first moves (keep
    // the last of it, so the curve starts at 50).
    const firstMove = points.findIndex((p) => Math.abs(p.rating - CR_START) > 1e-9);
    if (firstMove === -1) return points.slice(-1);
    if (firstMove > 0) return points.slice(firstMove - 1);
    return [{ at: new Date(points[0].at.getTime() - 1), rating: CR_START }, ...points];
  }

  /** Change since the driver's last race: CR now minus CR just before it. */
  function deltaSinceLastRace(userId: string, asOf: Date = new Date()): number | null {
    const last = entriesOf(userId, asOf)[0];
    if (!last) return null;
    const before = new Date(last.race.at.getTime() - 1);
    return rate(userId, asOf).rating - rate(userId, before).rating;
  }

  const userIds = new Set<string>([
    ...resultsByUser.keys(),
    ...regsByUser.keys(),
    ...adjByUser.keys(),
    ...streamsByUser.keys(),
  ]);

  /** Every counted race of the driver, newest first (the history table). */
  function racesOf(userId: string, asOf: Date = new Date()): CrRaceEntry[] {
    return entriesOf(userId, asOf);
  }

  /** Every streamed round of the driver with the CR it brought, newest first.
   *  Same rule as rate(): a race that was also driven is no stream entry. */
  function streamsOf(userId: string, asOf: Date = new Date()): CrStreamEntry[] {
    const driven = new Set(entriesOf(userId, asOf).map((e) => e.race.key));
    const keys = new Set((streamsByUser.get(userId) ?? []).map((s) => s.raceKey));
    const attended = [...new Set([...driven, ...keys])]
      .map((k) => raceByKey.get(k))
      .filter((r): r is CrRace => !!r && r.at <= asOf)
      .sort((a, b) => a.at.getTime() - b.at.getTime() || a.raceNumber - b.raceNumber);
    const byRound = new Map<string, CrStreamEntry>();
    attended.forEach((race, i) => {
      if (driven.has(race.key)) return;
      const gain = CR_W_ATTENDANCE * (attendanceFor(i + 1) - attendanceFor(i));
      const e = byRound.get(race.roundId);
      if (e) {
        e.races += 1;
        e.gain += gain;
      } else byRound.set(race.roundId, { race, races: 1, gain });
    });
    return [...byRound.values()].sort((a, b) => b.race.at.getTime() - a.race.at.getTime());
  }

  /** Deductions outside a race entry ever, newest first. */
  function adjustmentsOf(userId: string, asOf: Date = new Date()): CrAdjustment[] {
    return (adjByUser.get(userId) ?? []).filter((a) => a.at <= asOf).sort(byAtDesc);
  }

  return { rate, history, deltaSinceLastRace, racesOf, streamsOf, adjustmentsOf, userIds, races };
}
