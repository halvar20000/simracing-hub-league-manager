import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { appUserId, bearer, NO_STORE } from "@/lib/app-auth";
import { expoEndpoint } from "@/lib/push";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST { pushToken? } — end this app's session and stop its notifications. */
export async function POST(req: NextRequest) {
  const userId = await appUserId(req);
  if (!userId) return NextResponse.json({ ok: true }, { headers: NO_STORE });
  const body = (await req.json().catch(() => null)) as { pushToken?: unknown } | null;
  const endpoint = expoEndpoint(body?.pushToken);
  if (endpoint) await prisma.pushSubscription.deleteMany({ where: { endpoint, userId } });
  await prisma.session.deleteMany({ where: { sessionToken: bearer(req)! } });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
