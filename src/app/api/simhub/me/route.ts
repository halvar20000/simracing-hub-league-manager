/**
 * GET /api/simhub/me - the connected driver for the SimHub plugin's page:
 * name, iRacing id and his CAS Rating (same numbers as /me and the ranking).
 * Auth: the personal logger token the plugin got by pairing
 * (`Authorization: Bearer <token>`).
 */
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { tokenFromRequest, userByRaceLoggerToken, displayName } from "@/lib/race-logger";
import { getCasRatingCached } from "@/lib/cas-rating-data";
import { crOf } from "@/lib/my-cas";
import { touchSimhubUser, pluginVersion } from "@/lib/simhub-records";
import {
  round1,
  CR_WINDOW,
  CR_START,
  CR_PLACE_MAX,
  CR_CLEAN_MAX,
  CR_CLEAN_PER_INCIDENT,
  CR_W_PERFORMANCE,
  CR_W_ATTENDANCE,
  CR_ATT_RACES_FOR_90,
} from "@/lib/cas-rating";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const user = await userByRaceLoggerToken(tokenFromRequest(req));
  if (!user) return NextResponse.json({ ok: false, error: "Invalid or unknown token" }, { status: 401 });
  await touchSimhubUser(user.id, { version: pluginVersion(req.headers.get("user-agent")) });
  const u = await prisma.user.findUnique({ where: { id: user.id }, select: { iracingMemberId: true } });
  let cr = null;
  let crLive = null;
  try {
    const { engine } = await getCasRatingCached(prisma);
    const now = new Date();
    const c = crOf(engine, user.id, now);
    // What the plugin needs to estimate the CR after the race being driven
    // (same formula as cas-rating.ts: one more race at the front of the window).
    const r = engine.rate(user.id, now);
    crLive = {
      rating: r.rating,
      window: r.windowRaces.map((e) => ({ total: e.total, at: e.race.at.toISOString() })),
      adjustments: r.adjustments.map((a) => ({ points: a.points, at: a.at.toISOString() })),
      attendanceRaces: r.attendanceRaces,
      k: {
        window: CR_WINDOW,
        start: CR_START,
        placeMax: CR_PLACE_MAX,
        cleanMax: CR_CLEAN_MAX,
        cleanPerIncident: CR_CLEAN_PER_INCIDENT,
        wPerformance: CR_W_PERFORMANCE,
        wAttendance: CR_W_ATTENDANCE,
        attRacesFor90: CR_ATT_RACES_FOR_90,
      },
    };
    cr = {
      rated: c._rated,
      rating: round1(c.rating),
      delta: c.delta === null ? null : round1(c.delta),
      place: c.place,
      rankedCount: c.rankedCount,
      races: c.races,
      performance: round1(c.performance),
      attendance: round1(c.attendance),
    };
  } catch {
    /* rating unavailable - the plugin shows the name only */
  }
  return NextResponse.json(
    { ok: true, name: displayName(user), iracingId: u?.iracingMemberId ?? null, cr, crLive },
    { headers: { "Cache-Control": "no-store" } }
  );
}
