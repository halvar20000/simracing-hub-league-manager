/**
 * The connected driver's own reference laps (SimHub plugin, pedal arrow):
 * one per track + car, dry / wet separately. See src/lib/simhub-laps.ts.
 *
 *   GET    /api/simhub/lap?track=&car=&wet=0|1  → { ok, lap | null }
 *   POST   /api/simhub/lap  {track, car, wet, lap} → { ok, stored, lapTime } (the faster lap stays)
 *   DELETE /api/simhub/lap?track=&car=&wet=0|1  → { ok }
 *
 * Auth: the personal token from the pairing (`Authorization: Bearer <token>`);
 * a driver only ever reaches his own laps.
 */
import { NextRequest, NextResponse } from "next/server";
import { tokenFromRequest, userByRaceLoggerToken } from "@/lib/race-logger";
import { MAX_BODY, deleteLap, loadLap, parseLap, parseSlot, storeLap } from "@/lib/simhub-laps";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const bad = (error: string, status = 400) => json({ ok: false, error }, status);

const slotOf = (req: NextRequest) => {
  const q = new URL(req.url).searchParams;
  return parseSlot(q.get("track"), q.get("car"), q.get("wet"));
};

export async function GET(req: NextRequest) {
  const user = await userByRaceLoggerToken(tokenFromRequest(req));
  if (!user) return bad("Invalid or unknown token", 401);
  const slot = slotOf(req);
  if (!slot) return bad("bad track / car / wet");
  return json({ ok: true, lap: await loadLap(user.id, slot) });
}

export async function POST(req: NextRequest) {
  const user = await userByRaceLoggerToken(tokenFromRequest(req));
  if (!user) return bad("Invalid or unknown token", 401);
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) return bad("too large", 413);
  const text = await req.text();
  if (text.length > MAX_BODY) return bad("too large", 413);
  let body: Record<string, unknown> | null = null;
  try {
    body = JSON.parse(text);
  } catch {
    return bad("not JSON");
  }
  const slot = parseSlot(body?.track, body?.car, body?.wet);
  const lap = parseLap(body?.lap);
  if (!slot || !lap) return bad(slot ? "not a usable lap" : "bad track / car / wet");
  const r = await storeLap(user.id, slot, lap);
  if (r === "full") return bad("too many laps stored", 409);
  return json({ ok: true, ...r });
}

export async function DELETE(req: NextRequest) {
  const user = await userByRaceLoggerToken(tokenFromRequest(req));
  if (!user) return bad("Invalid or unknown token", 401);
  const slot = slotOf(req);
  if (!slot) return bad("bad track / car / wet");
  await deleteLap(user.id, slot);
  return json({ ok: true });
}
