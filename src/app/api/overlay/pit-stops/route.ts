/**
 * STORED pit stops with tire readings (Race Logger + SimHub plugin), any age -
 * for race summaries and for the stream after a redeploy. The live feed for
 * the overlay during a race stays /api/overlay/pit-tires (memory, polling).
 *
 *   GET /api/overlay/pit-stops                  → { races: [...] } newest first
 *   GET /api/overlay/pit-stops?subsession=<id>  → { race: {..., stops} } | 404
 *
 * Public + CORS-open like the other overlay endpoints (the live feed already
 * shows the same data). No internal user ids.
 */
import { NextRequest, NextResponse } from "next/server";
import { listStoredRaces, loadStoredRace } from "@/lib/simhub-records";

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

export async function GET(req: NextRequest) {
  const v = new URL(req.url).searchParams.get("subsession");
  if (v == null) {
    return NextResponse.json({ races: await listStoredRaces(100) }, { headers: HEADERS });
  }
  if (!/^\d{1,12}$/.test(v)) return NextResponse.json({ error: "bad subsession" }, { status: 400, headers: HEADERS });
  const race = await loadStoredRace(Number(v));
  if (!race) return NextResponse.json({ error: "no stops stored for this subsession" }, { status: 404, headers: HEADERS });
  return NextResponse.json({ race }, { headers: HEADERS });
}
