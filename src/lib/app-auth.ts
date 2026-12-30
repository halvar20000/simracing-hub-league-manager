/**
 * Sign-in of the native CAS app (iOS / Android, project CAS_App).
 *
 * The app pairs like the iPhone home-screen app (src/lib/app-login.ts) but gets
 * the session token itself and sends it as `Authorization: Bearer <token>`.
 * It is a normal database session, so signing out or deleting the user ends it.
 * Lasts APP_SESSION_DAYS and is extended while the app is in use.
 * Not "use server": imported by the /api/app routes only.
 */
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";

export const APP_SESSION_DAYS = 180;
const DAY = 86_400_000;

export const NO_STORE = { "Cache-Control": "no-store" };

export function bearer(req: NextRequest): string | null {
  const m = /^Bearer ([0-9a-f]{64})$/.exec(req.headers.get("authorization") ?? "");
  return m ? m[1] : null;
}

export async function appUserId(req: NextRequest, now = new Date()): Promise<string | null> {
  const token = bearer(req);
  if (!token) return null;
  const s = await prisma.session.findUnique({
    where: { sessionToken: token },
    select: { userId: true, expires: true },
  });
  if (!s || s.expires <= now) return null;
  if (s.expires.getTime() - now.getTime() < (APP_SESSION_DAYS / 2) * DAY) {
    await prisma.session.updateMany({
      where: { sessionToken: token },
      data: { expires: new Date(now.getTime() + APP_SESSION_DAYS * DAY) },
    });
  }
  return s.userId;
}
