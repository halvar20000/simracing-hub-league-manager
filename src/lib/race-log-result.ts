/**
 * Race result from a Race Logger log (.jsonl) instead of iRacing's
 * eventresult JSON - for the "Aus Race-Log übernehmen" import.
 *
 * The logger writes, per session, a `session_start` (drivers with car number,
 * name, car, class, iRating - since logger 1.5.2 also cust_id / car_id /
 * team_id) and, when iRacing marks the result official, a `session_end` with
 * iRacing's own ResultsPositions (position, laps, best lap, incidents, reason
 * out). `lap` events carry the grid slot (`grid_pos`).
 *
 * NOT in a log (vs eventresult): iRating after the race (we take the one going
 * in), laps led, average lap, country, the stints of a team event. Team events
 * are therefore refused - use the eventresult JSON there.
 *
 * Pure: no Prisma, no fetch.
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- untyped JSON lines from the logger */
import { mapReasonOut, type ParsedDriver, type ParsedEvent, type ParsedSession } from "@/lib/iracing-json";

export type LogKind = "RACE" | "QUALIFY" | "OTHER";

export interface LogResultDriver {
  carIdx: number;
  /** iRacing customer id - only in logs from logger 1.5.2 on. */
  custId: number | null;
  carIracingId: number | null;
  name: string;
  carNumber: string | null;
  carName: string | null;
  carClass: string | null;
  iRating: number | null;
  team: string | null;
  position: number;
  lapsComplete: number;
  bestLapMs: number | null;
  bestLapNum: number | null;
  incidents: number;
  reasonOut: string;
  gridPos: number | null;
  /** qualifying lap from the session_end `qualify` block (logger 1.5.2+) */
  qualLapMs: number | null;
}

export interface LogResult {
  ok: boolean;
  error?: string;
  kind: LogKind;
  sessionType: string;
  sessionName: string;
  sessionNum: number | null;
  sessionId: number | null;
  subsessionId: number | null;
  track: string;
  trackConfig: string | null;
  official: boolean;
  teamRacing: boolean;
  hasCustIds: boolean;
  lapEvents: number;
  drivers: LogResultDriver[];
  maxLaps: number;
}

function num(v: unknown): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
}

function secToMs(v: unknown): number | null {
  const n = num(v);
  return n !== null && n > 0 ? Math.round(n * 1000) : null;
}

export function logKind(sessionType: string): LogKind {
  const t = sessionType.toLowerCase();
  if (t.includes("race")) return "RACE";
  if (t.includes("qualif")) return "QUALIFY";
  return "OTHER";
}

export function parseLogResult(text: string): LogResult {
  const out: LogResult = {
    ok: false, kind: "OTHER", sessionType: "", sessionName: "", sessionNum: null, sessionId: null,
    subsessionId: null, track: "", trackConfig: null, official: false, teamRacing: false,
    hasCustIds: false, lapEvents: 0, drivers: [], maxLaps: 0,
  };
  let start: any = null;
  let end: any = null;
  const grid = new Map<number, number>();
  for (const line of text.split("\n")) {
    const s = line.trim();
    if (!s || s[0] !== "{") continue;
    let ev: any;
    try { ev = JSON.parse(s); } catch { continue; }
    if (ev?.type === "session_start" && !start) start = ev;
    else if (ev?.type === "session_end") end = ev;          // a later (official) one wins
    else if (ev?.type === "lap") {
      out.lapEvents++;
      const ci = num(ev.car_idx), gp = num(ev.grid_pos);
      if (ci !== null && gp !== null && gp > 0 && !grid.has(ci)) grid.set(ci, gp);
    }
  }
  if (!start) return { ...out, error: "no session_start in the log" };
  out.sessionType = String(start.session_type ?? "");
  out.sessionName = String(start.session_name ?? "");
  out.kind = logKind(out.sessionType);
  out.sessionNum = num(start.session_num);
  out.sessionId = num(start.session_id) ?? num(start.session_unique_id);
  out.subsessionId = num(start.subsession_id);
  out.track = String(start.track ?? "");
  out.trackConfig = start.track_config ? String(start.track_config) : null;
  const drivers: any[] = Array.isArray(start.drivers) ? start.drivers : [];
  if (typeof start.team_racing === "boolean") out.teamRacing = start.team_racing;
  else {
    // older logs: a team event names the car after the team, not the driver
    const named = drivers.filter((d) => d?.team && d?.name);
    out.teamRacing = named.length >= 3 && named.filter((d) => d.team !== d.name).length > named.length / 2;
  }
  if (!end || !Array.isArray(end.final) || end.final.length === 0)
    return { ...out, error: "no final classification (session_end) - the log ended before iRacing published the result" };
  out.official = end.official === true;
  const byIdx = new Map<number, any>();
  for (const d of drivers) { const ci = num(d?.car_idx); if (ci !== null) byIdx.set(ci, d); }
  const qual = new Map<number, number>();
  for (const q of Array.isArray(end.qualify) ? end.qualify : []) {
    const ci = num(q?.car_idx), ms = secToMs(q?.best_lap);
    if (ci !== null && ms !== null) qual.set(ci, ms);
  }
  for (const r of end.final) {
    const ci = num(r?.car_idx);
    if (ci === null) continue;
    const d = byIdx.get(ci) ?? {};
    const pos = num(r.position) ?? 0;
    if (pos <= 0) continue;
    const cust = num(d.cust_id);
    out.drivers.push({
      carIdx: ci,
      custId: cust !== null && cust > 0 ? cust : null,
      carIracingId: num(d.car_id),
      name: String(d.name ?? r.driver ?? "").trim(),
      carNumber: (d.car_number ?? r.car_number ?? "") ? String(d.car_number ?? r.car_number) : null,
      carName: d.car ? String(d.car) : null,
      carClass: d.car_class ? String(d.car_class) : null,
      iRating: (num(d.irating) ?? 0) > 0 ? num(d.irating) : null,
      team: d.team ? String(d.team) : null,
      position: pos,
      lapsComplete: Math.max(0, num(r.laps_completed) ?? 0),
      bestLapMs: secToMs(r.best_lap),
      bestLapNum: (num(r.best_lap_num) ?? 0) > 0 ? num(r.best_lap_num) : null,
      incidents: Math.max(0, num(r.incidents) ?? 0),
      reasonOut: String(r.reason_out ?? "Running"),
      gridPos: ((num(r.starting_position) ?? 0) > 0 ? num(r.starting_position) : null) ?? grid.get(ci) ?? null,
      qualLapMs: qual.get(ci) ?? null,
    });
  }
  out.drivers.sort((a, b) => a.position - b.position);
  out.hasCustIds = out.drivers.length > 0 && out.drivers.every((d) => d.custId !== null);
  out.maxLaps = out.drivers.reduce((m, d) => Math.max(m, d.lapsComplete), 0);
  out.ok = out.drivers.length > 0;
  if (!out.ok) out.error = "the final classification is empty";
  return out;
}

/** Which of several logs of the same session to trust: official, then the one
 *  that saw the most laps (a PC that joined late misses grid slots). */
export function betterLog(a: LogResult, b: LogResult): LogResult {
  if (a.official !== b.official) return a.official ? a : b;
  if (a.hasCustIds !== b.hasCustIds) return a.hasCustIds ? a : b;
  return b.lapEvents > a.lapEvents ? b : a;
}

/** The SDK's ReasonOutStr is short ("Disco", "DQ"); the logger writes
 *  "Finished" when it is empty. In eventresult words for mapReasonOut. */
export function sdkReason(r: string): string {
  const t = r.trim().toLowerCase();
  if (t === "" || t === "finished" || t === "running") return "Running";
  if (t.startsWith("disco")) return "Disconnected";
  if (t === "dq" || t.startsWith("disq")) return "Disqualified";
  if (t === "dns" || t.startsWith("did not start")) return "DNS";
  return r;
}

function toParsedDriver(d: LogResultDriver, custId: number): ParsedDriver {
  return {
    custId,
    displayName: d.name,
    countryCode: null,
    finishPosition: d.position,
    startingPosition: d.gridPos,
    lapsComplete: d.lapsComplete,
    lapsLed: 0,
    bestLapMs: d.bestLapMs,
    bestLapNum: d.bestLapNum,
    avgLapMs: null,
    qualLapMs: d.qualLapMs,
    incidents: d.incidents,
    iRating: d.iRating,
    iRatingBefore: d.iRating,
    carClassShortName: d.carClass,
    carIracingId: d.carIracingId,
    carName: d.carName,
    carNumber: d.carNumber,
    reasonOut: d.reasonOut,
    finishStatus: mapReasonOut(sdkReason(d.reasonOut)),
  };
}

/**
 * ParsedEvent for the existing import, from the chosen log per session.
 * `custOf` resolves a log driver to an iRacing id (its own, or a roster match
 * for older logs); drivers it cannot resolve are left out and reported.
 */
export function eventFromLogs(
  races: LogResult[],
  qualify: LogResult | null,
  custOf: (d: LogResultDriver) => number | null
): { event: ParsedEvent; unresolved: LogResultDriver[] } {
  const unresolved: LogResultDriver[] = [];
  const session = (l: LogResult, kind: "RACE" | "QUALIFY", raceNumber: number): ParsedSession => {
    const drivers: ParsedDriver[] = [];
    for (const d of l.drivers) {
      const c = custOf(d);
      if (c === null) { if (kind === "RACE") unresolved.push(d); continue; }
      drivers.push(toParsedDriver(d, c));
    }
    return {
      kind, raceNumber, simSessionName: l.sessionName, simSessionType: kind === "RACE" ? 6 : 5,
      simSessionNumber: l.sessionNum ?? 0, drivers, teams: [], maxLaps: l.maxLaps,
    };
  };
  const sorted = races; // caller passes them in race order
  const sessions: ParsedSession[] = [];
  if (qualify) sessions.push(session(qualify, "QUALIFY", 1));
  sorted.forEach((l, i) => sessions.push(session(l, "RACE", i + 1)));
  // qualifying time from the race log's own `qualify` block when no quali log
  if (!qualify) {
    const q: ParsedDriver[] = [];
    for (const l of sorted) for (const d of l.drivers) {
      const c = custOf(d);
      if (c !== null && d.qualLapMs !== null && !q.some((x) => x.custId === c)) q.push(toParsedDriver(d, c));
    }
    if (q.length) {
      for (const x of q) x.bestLapMs = x.qualLapMs;
      sessions.unshift({ kind: "QUALIFY", raceNumber: 1, simSessionName: "QUALIFY", simSessionType: 5,
        simSessionNumber: -99, drivers: q, teams: [], maxLaps: 0 });
    }
  }
  const first = sorted[0];
  return {
    event: {
      subsessionId: first?.subsessionId ?? 0,
      trackName: first?.track ?? "Unknown",
      trackConfig: first?.trackConfig ?? null,
      startTime: new Date(),
      endTime: null,
      leagueName: null,
      sessions,
      raw: { rawSessionNames: sessions.map((s) => s.simSessionName) },
    },
    unresolved,
  };
}

export function normName(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export interface RosterEntry {
  iracingId: number | null;
  name: string;
  startNumber: string | null;
}

export type MatchHow = "id" | "number+name" | "name";

/**
 * Log driver -> roster entry. Logger 1.5.2+ carries the iRacing id. Older logs
 * only have the SDK's name (no middle names, no iRacing digit: "Florian
 * Rissler" for "Florian Rissler2") and the car number, so: same number AND
 * first + last word of the log name in the CLS name, else the name alone when
 * exactly one roster name fits. Anything less = not matched (shown to the admin).
 */
export function matchRoster(d: LogResultDriver, roster: RosterEntry[]): { entry: RosterEntry; how: MatchHow } | null {
  if (d.custId !== null) {
    const e = roster.find((r) => r.iracingId === d.custId);
    return e ? { entry: e, how: "id" } : null;
  }
  const words = normName(d.name).split(" ").filter(Boolean);
  if (words.length === 0) return null;
  const first = words[0], last = words[words.length - 1];
  const fits = (r: RosterEntry) => {
    const w = new Set(normName(r.name).replace(/\d+/g, " ").split(" ").filter(Boolean));
    return w.has(first) && w.has(last.replace(/\d+$/, ""));
  };
  const num = (d.carNumber ?? "").trim();
  if (num) {
    const byNum = roster.filter((r) => (r.startNumber ?? "").trim() === num && fits(r));
    if (byNum.length === 1) return { entry: byNum[0], how: "number+name" };
    // same number + same last name ("Andreas Bastian" = "AA Bastian")
    const lastOnly = roster.filter((r) => (r.startNumber ?? "").trim() === num &&
      normName(r.name).replace(/\d+/g, " ").split(" ").filter(Boolean).pop() === last.replace(/\d+$/, ""));
    if (lastOnly.length === 1) return { entry: lastOnly[0], how: "number+name" };
  }
  const byName = roster.filter(fits);
  return byName.length === 1 ? { entry: byName[0], how: "name" } : null;
}
