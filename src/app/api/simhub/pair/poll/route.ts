/**
 * POST /api/simhub/pair/poll {device_code} -> {status: pending | approved | denied |
 * expired}; approved carries {token, iracing_id, name} exactly once.
 */
import { NextRequest, NextResponse } from "next/server";
import { pollPairing } from "@/lib/simhub-pair";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  let code: unknown = null;
  try {
    code = ((await req.json()) as { device_code?: unknown })?.device_code;
  } catch {
    return NextResponse.json({ status: "expired", error: "Body is not JSON" }, { status: 400 });
  }
  return NextResponse.json(pollPairing(code), { headers: { "Cache-Control": "no-store" } });
}
