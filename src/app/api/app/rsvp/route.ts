import { after, NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { appUserId, NO_STORE } from "@/lib/app-auth";
import { isRsvpClosed } from "@/lib/rsvp-window";
import { refreshDiscordRsvpMessage, toggleDecline, upsertRsvp } from "@/lib/rsvp";
import { reconcileFillInsForRound } from "@/lib/waitlist";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STATUSES = ["ACCEPTED", "DECLINED", "TENTATIVE"] as const;
type Status = (typeof STATUSES)[number];

/**
 * POST { roundId, status } — answer for a round. In DECLINE_ONLY leagues the
 * status is DECLINED or null (= racing after all). Same steps as the website
 * actions in src/lib/actions/rsvp.ts; a closed window is refused here because
 * the app may show an old screen.
 */
export async function POST(req: NextRequest) {
  const fail = (error: string, status: number) =>
    NextResponse.json({ error }, { status, headers: NO_STORE });
  const userId = await appUserId(req);
  if (!userId) return fail("signed-out", 401);
  const body = (await req.json().catch(() => null)) as { roundId?: unknown; status?: unknown } | null;
  const roundId = body?.roundId;
  if (typeof roundId !== "string" || !roundId) return fail("bad-request", 400);
  const status = body?.status ?? null;
  if (status !== null && !STATUSES.includes(status as Status)) return fail("bad-request", 400);

  const round = await prisma.round.findUnique({
    where: { id: roundId },
    select: {
      startsAt: true,
      status: true,
      seasonId: true,
      season: { select: { league: { select: { slug: true, rsvpMode: true, rsvpCloseBeforeHours: true } } } },
    },
  });
  if (!round) return fail("round-not-found", 404);
  const league = round.season.league;
  if (isRsvpClosed({ ...round, rsvpCloseBeforeHours: league.rsvpCloseBeforeHours })) return fail("closed", 409);

  if (league.rsvpMode === "DECLINE_ONLY") {
    if (status !== null && status !== "DECLINED") return fail("bad-request", 400);
    // toggleDecline flips; only call it when the wanted state differs, so a
    // repeated tap cannot turn a decline back into a yes.
    const now = await prisma.roundRsvp.findFirst({
      where: { roundId, registration: { userId } },
      select: { status: true },
    });
    if ((now?.status === "DECLINED") !== (status === "DECLINED")) {
      const r = await toggleDecline({ roundId, userId, source: "WEBSITE", skipRefresh: true });
      if (!r.ok) return fail(r.reason, 403);
    }
  } else {
    if (status === null) return fail("bad-request", 400);
    const r = await upsertRsvp({ roundId, userId, status: status as Status, source: "WEBSITE", skipRefresh: true });
    if (!r.ok) return fail(r.reason, 403);
  }

  revalidatePath("/me");
  revalidatePath(`/leagues/${league.slug}/seasons/${round.seasonId}/rounds/${roundId}`);
  revalidatePath(`/admin/leagues/${league.slug}/seasons/${round.seasonId}/rounds/${roundId}/rsvp`);
  after(async () => {
    await refreshDiscordRsvpMessage(roundId).catch(() => {});
    await reconcileFillInsForRound(roundId).catch(() => {});
  });
  return NextResponse.json({ ok: true, status }, { headers: NO_STORE });
}
