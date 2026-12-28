/**
 * POST /api/race-control/penalties — penalty points for start zone offences from iCASControl.
 *   {league, subsession_id, session_num, penalties: [{cust_id, points, reason, driver?}]}
 * Auth: logger token of an ADMIN or STEWARD. See src/lib/start-penalties.ts.
 */
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { stewardFromRequest } from "@/lib/race-control-auth";
import { applyStartPenalties, parseStartPenalties } from "@/lib/start-penalties";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const auth = await stewardFromRequest(req);
  if ("error" in auth) return auth.error;
  const text = await req.text();
  if (text.length > 64 * 1024) return NextResponse.json({ ok: false, error: "Body too large" }, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ ok: false, error: "Body is not JSON" }, { status: 400 });
  }
  const parsed = parseStartPenalties(body);
  if (!parsed.ok) return NextResponse.json({ ok: false, error: parsed.error }, { status: 422 });
  const r = await applyStartPenalties(parsed.set);
  if (!r.ok) return NextResponse.json({ ok: false, error: r.error }, { status: r.status });
  for (const p of [`/admin/leagues/${r.league}/seasons/${r.seasonId}/penalty-pool`, `/leagues/${r.league}/seasons/${r.seasonId}/penalty-pool`, `/leagues/${r.league}/seasons/${r.seasonId}/standings`]) revalidatePath(p);
  return NextResponse.json({ ok: true, round: r.round, registered: r.registered, unknown: r.unknown });
}
