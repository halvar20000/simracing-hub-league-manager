/**
 * Drivers who may NOT start a race that is about to run — read by iCASControl
 * (iracing-overlays racecontrol/backend/startban.py), which removes them from
 * the iRacing session (`!remove #N`) as soon as they join, practice included.
 *
 * Today one rule: GT3 WCT Round 1 — APPROVED drivers whose "Eligible R1" flag
 * (eligibleRound1) is off, i.e. no classification event driven. Only once the
 * admins have started ticking the flag this season (default is false for
 * everyone), the same gate as the public roster's "Not eligible for R1" mark.
 *
 * Public + CORS-open like the other overlay endpoints: the same names are on
 * the public roster. Only rounds starting within [now − 12 h, now + 36 h].
 */
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { reinterpretLocalAsZone, LEAGUE_TIME_ZONE } from "@/lib/match-stream";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "no-store",
};

const BEFORE_MS = 36 * 3600_000;
const AFTER_MS = 12 * 3600_000;

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET() {
  const now = Date.now();
  // startsAt is a naive Berlin wall clock: widen the DB filter by a day and
  // do the exact window on the real instant.
  const rounds = await prisma.round.findMany({
    where: {
      roundNumber: 1,
      status: { not: "COMPLETED" },
      startsAt: { gte: new Date(now - AFTER_MS - 86_400_000), lte: new Date(now + BEFORE_MS + 86_400_000) },
      season: { status: { in: ["ACTIVE", "OPEN_REGISTRATION"] }, league: { slug: "cas-gt3-wct" } },
    },
    select: {
      id: true,
      roundNumber: true,
      startsAt: true,
      seasonId: true,
      season: { select: { name: true, league: { select: { slug: true, name: true } } } },
    },
  });

  const out = [];
  for (const r of rounds) {
    const start = reinterpretLocalAsZone(r.startsAt, LEAGUE_TIME_ZONE);
    if (start.getTime() < now - AFTER_MS || start.getTime() > now + BEFORE_MS) continue;
    const regs = await prisma.registration.findMany({
      where: { seasonId: r.seasonId, status: "APPROVED", isTeamManager: false },
      select: {
        eligibleRound1: true,
        user: { select: { iracingMemberId: true, firstName: true, lastName: true, name: true } },
      },
    });
    if (!regs.some((x) => x.eligibleRound1)) continue; // flag not maintained yet
    const drivers = regs
      .filter((x) => !x.eligibleRound1 && x.user.iracingMemberId)
      .map((x) => ({
        iracingId: Number(x.user.iracingMemberId),
        name: `${x.user.firstName ?? ""} ${x.user.lastName ?? ""}`.trim() || x.user.name || "",
      }))
      .filter((d) => Number.isFinite(d.iracingId) && d.iracingId > 0);
    out.push({
      leagueSlug: r.season.league.slug,
      leagueName: r.season.league.name,
      seasonId: r.seasonId,
      seasonName: r.season.name,
      roundId: r.id,
      roundNumber: r.roundNumber,
      startsAt: start.toISOString(),
      reason: "not-eligible-r1",
      message: "Not eligible for Round 1 (no classification event driven)",
      drivers,
    });
  }
  return NextResponse.json({ generatedAt: new Date(now).toISOString(), rounds: out }, { headers: CORS_HEADERS });
}
