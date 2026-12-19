/**
 * "Aus Race-Log übernehmen": the race result of a round built from the Race
 * Logger logs uploaded to it (RaceLogUpload.roundId) instead of the iRacing
 * eventresult JSON. Server-only (Prisma + blob fetch); the parsing is in
 * race-log-result.ts. Used by the import page (preview) and the import action.
 */
import { prisma } from "@/lib/prisma";
import type { ParsedEvent } from "@/lib/iracing-json";
import {
  betterLog, eventFromLogs, matchRoster, parseLogResult,
  type LogResult, type LogResultDriver, type MatchHow, type RosterEntry,
} from "@/lib/race-log-result";

export interface LogSessionView {
  label: string;               // "Race 1 · HEAT 1"
  log: LogResult;
  fileName: string;
  uploader: string;
  candidates: number;          // logs of this session in CLS
  rows: { d: LogResultDriver; cls: string | null; how: MatchHow | null }[];
}

export interface RaceLogImport {
  races: LogSessionView[];
  qualify: { fileName: string; uploader: string; drivers: number } | null;
  qualifyFromRaceLog: boolean;
  warnings: string[];
  blocking: string | null;     // why it cannot be imported
  event: ParsedEvent | null;
  unmatched: number;
}

const nameOf = (u: { firstName: string | null; lastName: string | null; name: string | null } | null) =>
  (u ? [u.firstName, u.lastName].filter(Boolean).join(" ").trim() || u.name || "" : "") || "?";

export async function loadRaceLogImport(roundId: string, seasonId: string): Promise<RaceLogImport> {
  const res: RaceLogImport = {
    races: [], qualify: null, qualifyFromRaceLog: false, warnings: [], blocking: null, event: null, unmatched: 0,
  };
  const uploads = await prisma.raceLogUpload.findMany({
    where: { roundId },
    select: {
      id: true, fileName: true, blobUrl: true, startedAt: true, createdAt: true,
      uploadedBy: { select: { firstName: true, lastName: true, name: true } },
    },
    orderBy: { createdAt: "asc" },
  });
  if (uploads.length === 0) {
    res.blocking = "No race logs are attached to this round yet (Race Center page).";
    return res;
  }

  type Got = { log: LogResult; fileName: string; uploader: string; t: number };
  const got: Got[] = [];
  for (const u of uploads) {
    try {
      const r = await fetch(u.blobUrl, { cache: "no-store" });
      if (!r.ok) { res.warnings.push(`${u.fileName}: download failed (HTTP ${r.status})`); continue; }
      const log = parseLogResult(await r.text());
      if (!log.ok) { if (log.kind !== "OTHER") res.warnings.push(`${u.fileName}: ${log.error}`); continue; }
      got.push({ log, fileName: u.fileName, uploader: nameOf(u.uploadedBy),
        t: (u.startedAt ?? u.createdAt).getTime() });
    } catch {
      res.warnings.push(`${u.fileName}: could not be read`);
    }
  }

  // one entry per session: (hosted session, SessionNum); the best log of each
  const groups = new Map<string, { best: Got; n: number; t: number }>();
  for (const g of got) {
    if (g.log.kind === "OTHER") continue;
    const key = `${g.log.kind}|${g.log.sessionId ?? g.log.subsessionId ?? "?"}|${g.log.sessionNum ?? "?"}`;
    const cur = groups.get(key);
    if (!cur) groups.set(key, { best: g, n: 1, t: g.t });
    else {
      const b = betterLog(cur.best.log, g.log) === g.log ? g : cur.best;
      groups.set(key, { best: b, n: cur.n + 1, t: Math.min(cur.t, g.t) });
    }
  }
  const races = [...groups.values()].filter((x) => x.best.log.kind === "RACE")
    .sort((a, b) => a.t - b.t || (a.best.log.sessionNum ?? 0) - (b.best.log.sessionNum ?? 0));
  const qual = [...groups.values()].filter((x) => x.best.log.kind === "QUALIFY").sort((a, b) => b.t - a.t)[0] ?? null;

  if (races.length === 0) {
    res.blocking = "None of the logs of this round is a race with a final classification.";
    return res;
  }
  if (races.some((r) => r.best.log.teamRacing)) {
    res.blocking = "Team event: a log only knows the driver in the car at the end, not the stints - please import the iRacing eventresult JSON.";
    return res;
  }
  if (races.length > 2) res.warnings.push(`${races.length} race sessions found - check that they all belong to this round.`);
  for (const r of races) if (!r.best.log.official)
    res.warnings.push(`${r.best.log.sessionName}: the log closed before iRacing marked the result official - it may still change.`);

  const regs = await prisma.registration.findMany({
    where: { seasonId, status: "APPROVED" },
    select: { startNumber: true, user: { select: { iracingMemberId: true, firstName: true, lastName: true, name: true } } },
  });
  const roster: RosterEntry[] = regs.map((r) => ({
    iracingId: r.user.iracingMemberId ? parseInt(r.user.iracingMemberId, 10) || null : null,
    name: nameOf(r.user),
    startNumber: r.startNumber,
  }));
  const matchOf = (d: LogResultDriver) => matchRoster(d, roster);
  const custOf = (d: LogResultDriver) => {
    const m = matchOf(d);
    return m?.entry.iracingId ?? (d.custId !== null ? d.custId : null);
  };

  races.forEach((r, i) => {
    const rows = r.best.log.drivers.map((d) => {
      const m = matchOf(d);
      return { d, cls: m?.entry.name ?? null, how: m?.how ?? null };
    });
    res.unmatched += rows.filter((x) => !x.cls).length;
    res.races.push({
      label: `Race ${i + 1} · ${r.best.log.sessionName || r.best.log.sessionType}`,
      log: r.best.log, fileName: r.best.fileName, uploader: r.best.uploader, candidates: r.n, rows,
    });
  });
  if (qual) res.qualify = { fileName: qual.best.fileName, uploader: qual.best.uploader, drivers: qual.best.log.drivers.length };
  else res.qualifyFromRaceLog = races.some((r) => r.best.log.drivers.some((d) => d.qualLapMs !== null));
  if (!qual && !res.qualifyFromRaceLog)
    res.warnings.push("No qualifying times in the logs - the qualifying column stays empty.");
  if (races.some((r) => r.best.log.drivers.every((d) => d.gridPos === null)))
    res.warnings.push("A log has no grid positions (older logger) - start positions stay empty.");

  res.event = eventFromLogs(races.map((r) => r.best.log), qual?.best.log ?? null, custOf).event;
  return res;
}
