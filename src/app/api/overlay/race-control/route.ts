/**
 * Public feed of live Race Control messages for the drivers' CAS SimHub plugin.
 *
 * Query params:
 *   - subsession (required) — iRacing SubSessionID of the hosted race the
 *                              driver is in (WeekendInfo.SubSessionID)
 *   - car        (optional) — the driver's car number ("07"): adds the private
 *                              lines for that car
 *   - cust       (optional) — the driver's iRacing customer id: same, by id
 *   - after      (optional) — only messages with an id above this (polling)
 *
 * Filled by iCASControl via POST /api/race-control/message. Unauthenticated
 * and CORS-open like the other overlay endpoints; never cached.
 */
import { NextRequest, NextResponse } from "next/server";
import { cleanCarNumber, listRcMessages } from "@/lib/race-control-store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "no-store",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: HEADERS });
}

function intParam(v: string | null): number | null {
  if (v == null || !/^\d{1,12}$/.test(v)) return null;
  return Number(v);
}

export async function GET(req: NextRequest) {
  const sp = new URL(req.url).searchParams;
  const subsessionId = intParam(sp.get("subsession"));
  if (!subsessionId) {
    return NextResponse.json({ ok: false, error: "subsession required" }, { status: 400, headers: HEADERS });
  }
  const msgs = listRcMessages({
    subsessionId,
    afterId: intParam(sp.get("after")) ?? undefined,
    carNumber: cleanCarNumber(sp.get("car")),
    custId: intParam(sp.get("cust")),
  }).map(({ senderId: _senderId, ...rest }) => rest); // internal id stays private
  return NextResponse.json({ now: new Date().toISOString(), messages: msgs }, { headers: HEADERS });
}
