/**
 * POST /api/simhub/pair/start  {client?}  ->  {device_code, user_code, verify_url,
 * interval, expires_in}. Public: anyone may START a pairing, only a signed-in
 * driver can confirm it (see src/lib/simhub-pair.ts).
 */
import { NextRequest, NextResponse } from "next/server";
import { clientIp, PAIR_POLL_S, PAIR_TTL_MS, startPairing } from "@/lib/simhub-pair";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  let client = "simhub";
  try {
    const b = (await req.json()) as { client?: unknown };
    if (typeof b?.client === "string") client = b.client;
  } catch {
    /* empty body is fine */
  }
  const r = startPairing(clientIp(req), client);
  if (!r.ok) return NextResponse.json({ ok: false, error: r.error }, { status: 429 });
  const origin = req.nextUrl.origin.startsWith("http://localhost")
    ? req.nextUrl.origin
    : "https://league.simracing-hub.com";
  return NextResponse.json(
    {
      ok: true,
      device_code: r.pairing.deviceCode,
      user_code: r.pairing.userCode,
      verify_url: `${origin}/simhub/pair?code=${encodeURIComponent(r.pairing.userCode)}`,
      interval: PAIR_POLL_S,
      expires_in: Math.round(PAIR_TTL_MS / 1000),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
