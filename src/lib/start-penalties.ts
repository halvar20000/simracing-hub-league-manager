/**
 * Penalty points for start zone offences, sent by iCASControl at the green flag
 * (POST /api/race-control/penalties). They become ordinary pool penalties
 * (source IRACECONTROL_IMPORT, type POINTS_DEDUCTION) of the round being raced.
 *
 * - Only leagues whose scoring system runs the pool in FULL mode: elsewhere a
 *   points deduction would hit the standings at once.
 * - The round is the league's round that starts around now, so a test race on
 *   another day cannot hand out points.
 * - One set per race (iRacing subsession + session number): sending it again
 *   replaces the set. The row ids are kept in AppSetting `startpen:<sub>:<num>`.
 */
import { prisma } from "@/lib/prisma";
import { recomputePenaltyPoolForSeason } from "@/lib/penalty-pool";

export const MAX_POINTS = 10;
const BEFORE_MS = 60 * 60 * 1000; // round start minus 1 h ...
const AFTER_MS = 6 * 60 * 60 * 1000; // ... to plus 6 h
const MAX_DRIVERS = 80;

export type StartPenalty = { custId: number; points: number; reason: string; driver: string };
export type StartPenaltySet = { league: string; subsession: number; sessionNum: number; penalties: StartPenalty[] };

export function parseStartPenalties(body: unknown): { ok: true; set: StartPenaltySet } | { ok: false; error: string } {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const int = (v: unknown) => (typeof v === "number" && Number.isInteger(v) ? v : NaN);
  const league = typeof b.league === "string" ? b.league.trim().toLowerCase() : "";
  if (!/^[a-z0-9-]{2,60}$/.test(league)) return { ok: false, error: "league missing" };
  const subsession = int(b.subsession_id), sessionNum = int(b.session_num);
  if (!(subsession > 0) || !(sessionNum >= 0 && sessionNum < 100)) return { ok: false, error: "subsession_id / session_num missing" };
  if (!Array.isArray(b.penalties) || b.penalties.length > MAX_DRIVERS) return { ok: false, error: "penalties must be a list" };
  const byDriver = new Map<number, StartPenalty>();
  for (const raw of b.penalties) {
    const p = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const custId = int(p.cust_id), points = int(p.points);
    if (!(custId > 0)) return { ok: false, error: "cust_id missing" };
    if (!(points >= 1 && points <= MAX_POINTS)) return { ok: false, error: `points must be 1 to ${MAX_POINTS}` };
    if (byDriver.has(custId)) return { ok: false, error: `driver ${custId} is in the list twice` };
    byDriver.set(custId, {
      custId, points,
      reason: String(p.reason ?? "").replace(/\s+/g, " ").trim().slice(0, 500) || "Startzonen",
      driver: String(p.driver ?? "").trim().slice(0, 80),
    });
  }
  return { ok: true, set: { league, subsession, sessionNum, penalties: [...byDriver.values()] } };
}

export type ApplyResult =
  | { ok: false; status: number; error: string }
  | { ok: true; league: string; seasonId: string; round: number; registered: { driver: string; points: number }[]; unknown: string[] };

export async function applyStartPenalties(set: StartPenaltySet, now = new Date()): Promise<ApplyResult> {
  const rounds = await prisma.round.findMany({
    where: {
      season: { league: { slug: set.league }, status: { in: ["OPEN_REGISTRATION", "ACTIVE"] } },
      startsAt: { gte: new Date(now.getTime() - AFTER_MS), lte: new Date(now.getTime() + BEFORE_MS) },
    },
    select: { id: true, roundNumber: true, seasonId: true, season: { select: { scoringSystem: { select: { penaltyPoolMode: true } } } } },
  });
  if (rounds.length === 0) return { ok: false, status: 409, error: `No round of ${set.league} is being raced now` };
  if (rounds.length > 1) return { ok: false, status: 409, error: `More than one round of ${set.league} is being raced now` };
  const round = rounds[0];
  if (round.season.scoringSystem.penaltyPoolMode !== "FULL") {
    return { ok: false, status: 409, error: `${set.league} has no full penalty pool` };
  }

  const regs = await prisma.registration.findMany({
    where: {
      seasonId: round.seasonId, status: "APPROVED",
      user: { iracingMemberId: { in: set.penalties.map((p) => String(p.custId)) } },
    },
    select: { id: true, user: { select: { iracingMemberId: true, firstName: true, lastName: true } } },
  });
  const regByCust = new Map(regs.map((r) => [r.user.iracingMemberId, r]));
  const registered: { driver: string; points: number }[] = [];
  const unknown: string[] = [];
  const key = `startpen:${set.subsession}:${set.sessionNum}`;

  await prisma.$transaction(async (tx) => {
    // two iCASControl at once: one after the other
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`;
    const old = await tx.appSetting.findUnique({ where: { key } });
    const oldIds: string[] = old ? JSON.parse(old.value) : [];
    if (oldIds.length) await tx.penalty.deleteMany({ where: { id: { in: oldIds }, source: "IRACECONTROL_IMPORT" } });
    const ids: string[] = [];
    for (const p of set.penalties) {
      const reg = regByCust.get(String(p.custId));
      if (!reg) { unknown.push(p.driver || String(p.custId)); continue; }
      const row = await tx.penalty.create({
        data: {
          registrationId: reg.id, roundId: round.id, source: "IRACECONTROL_IMPORT",
          type: "POINTS_DEDUCTION", pointsValue: p.points, reason: p.reason,
        },
        select: { id: true },
      });
      ids.push(row.id);
      registered.push({ driver: `${reg.user.firstName ?? ""} ${reg.user.lastName ?? ""}`.trim() || p.driver, points: p.points });
    }
    const value = JSON.stringify(ids);
    await tx.appSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
  });
  await recomputePenaltyPoolForSeason(round.seasonId);
  return { ok: true, league: set.league, seasonId: round.seasonId, round: round.roundNumber, registered, unknown };
}
