/**
 * Race Control messages from iCASControl (the stewards' tool) for the drivers.
 *
 *   POST /api/race-control/message  → JSON {subsession_id, session_num?,
 *        messages: [{kind, text, car?, cust_id?, driver?, private?, t_session?}]}
 *   GET  /api/race-control/message  → token check ("Test" button in iCAS)
 *
 * Auth: the personal logger token of a CLS user with role ADMIN or STEWARD
 * (`Authorization: Bearer <token>`) — only stewards may put lines on the
 * drivers' dashes. Stored in memory only — see src/lib/race-control-store.ts.
 * Read by the drivers' CAS SimHub plugin via GET /api/overlay/race-control.
 */
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { tokenFromRequest, userByRaceLoggerToken, displayName } from "@/lib/race-logger";
import { addRcMessages, parseRcBody } from "@/lib/race-control-store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_BYTES = 64 * 1024;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status });
}

async function steward(req: NextRequest) {
  const user = await userByRaceLoggerToken(tokenFromRequest(req));
  if (!user) return { error: json({ ok: false, error: "Invalid or unknown token" }, 401) };
  const row = await prisma.user.findUnique({ where: { id: user.id }, select: { role: true } });
  if (!row || (row.role !== "ADMIN" && row.role !== "STEWARD")) {
    return { error: json({ ok: false, error: "Only stewards and admins may send race control messages" }, 403) };
  }
  return { user };
}

export async function GET(req: NextRequest) {
  const r = await steward(req);
  if ("error" in r) return r.error;
  return json({ ok: true, name: displayName(r.user) });
}

export async function POST(req: NextRequest) {
  const r = await steward(req);
  if ("error" in r) return r.error;

  let body: unknown;
  try {
    const text = await req.text();
    if (text.length > MAX_BYTES) return json({ ok: false, error: "Body too large" }, 413);
    body = JSON.parse(text);
  } catch {
    return json({ ok: false, error: "Body is not JSON" }, 400);
  }

  const parsed = parseRcBody(body);
  if (!parsed.ok) return json({ ok: false, error: parsed.error }, 422);
  const added = addRcMessages({ userId: r.user.id, name: displayName(r.user) }, parsed.messages);
  if (!added.ok) return json({ ok: false, error: added.error }, 429);
  return json({ ok: true, ids: added.ids });
}
