import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { appUserId, NO_STORE } from "@/lib/app-auth";
import { DEFAULT_PUSH_TOPICS, expoEndpoint, isPushTopic, pushTestToUser } from "@/lib/push";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST { token, topics?, platform?, test? } — register this phone (Expo push
 * token) or change its topics; without `topics` the stored ones stay.
 */
export async function POST(req: NextRequest) {
  const userId = await appUserId(req);
  if (!userId) return NextResponse.json({ error: "signed-out" }, { status: 401, headers: NO_STORE });
  const b = (await req.json().catch(() => null)) as {
    token?: unknown;
    topics?: unknown;
    platform?: unknown;
    test?: unknown;
  } | null;
  const endpoint = expoEndpoint(b?.token);
  if (!endpoint) return NextResponse.json({ error: "bad-request" }, { status: 400, headers: NO_STORE });
  const topics = Array.isArray(b?.topics)
    ? [...new Set(b.topics.filter((t): t is string => typeof t === "string").filter(isPushTopic))]
    : null;
  const userAgent = `CAS app ${typeof b?.platform === "string" ? b.platform.slice(0, 40) : ""}`.trim();
  const row = await prisma.pushSubscription.upsert({
    where: { endpoint },
    create: { userId, endpoint, p256dh: "", auth: "", topics: topics ?? DEFAULT_PUSH_TOPICS, userAgent },
    update: { userId, userAgent, failCount: 0, ...(topics ? { topics } : {}) },
    select: { topics: true },
  });
  const sent = b?.test === true ? await pushTestToUser(userId) : undefined;
  return NextResponse.json({ ok: true, topics: row.topics, sent }, { headers: NO_STORE });
}
