import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { appUserId, NO_STORE } from "@/lib/app-auth";
import { loadMyCas } from "@/lib/my-cas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET — the app's start screen: the same data as /me. */
export async function GET(req: NextRequest) {
  const userId = await appUserId(req);
  if (!userId) return NextResponse.json({ error: "signed-out" }, { status: 401, headers: NO_STORE });
  return NextResponse.json(await loadMyCas(prisma, userId), { headers: NO_STORE });
}
