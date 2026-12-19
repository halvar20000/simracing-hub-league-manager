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
import { round1 } from "@/lib/cas-rating";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const user = await userByRaceLoggerToken(tokenFromRequest(req));
  if (!user) return NextResponse.json({ ok: false, error: "Invalid or unknown token" }, { status: 401 });
  const u = await prisma.user.findUnique({ where: { id: user.id }, select: { iracingMemberId: true } });
  let cr = null;
  try {
    const { engine } = await getCasRatingCached(prisma);
    const c = crOf(engine, user.id, new Date());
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
    { ok: true, name: displayName(user), iracingId: u?.iracingMemberId ?? null, cr },
    { headers: { "Cache-Control": "no-store" } }
  );
}
