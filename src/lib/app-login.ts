/**
 * Sign-in hand-off for the installed iPhone app (v2.81.3).
 *
 * A home-screen web app on iOS has its own cookie jar. The Discord login leaves
 * it (Safari sheet, or the Discord app, which then returns to Safari), so the
 * session cookie lands in Safari and the app stays signed out. Instead:
 *   1. the app asks for a pairing: a short CODE (shown, put in the link) and a
 *      SECRET (kept by the app only);
 *   2. in any browser the driver signs in and confirms the code on /app-login;
 *   3. the app polls with code + secret and receives its own session cookie.
 * The code alone never yields a session, the secret never leaves the app.
 * State in AppSetting `app-login:<CODE>`, 10 minutes, one use.
 * Not "use server": imported by the API route and the page.
 */
import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";

const PREFIX = "app-login:";
export const APP_LOGIN_TTL_MS = 10 * 60_000;
const SESSION_DAYS = 30; // Auth.js default maxAge
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I

type Row = { secretHash: string; createdAt: number; userId: string | null };

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export function normaliseCode(raw: string | null | undefined): string | null {
  const c = (raw ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return c.length === 8 && [...c].every((ch) => ALPHABET.includes(ch)) ? c : null;
}

export const formatCode = (c: string) => `${c.slice(0, 4)}-${c.slice(4)}`;

async function read(code: string): Promise<Row | null> {
  const row = await prisma.appSetting.findUnique({ where: { key: PREFIX + code } });
  if (!row) return null;
  try {
    const v = JSON.parse(row.value) as Row;
    if (Date.now() - v.createdAt > APP_LOGIN_TTL_MS) return null;
    return v;
  } catch {
    return null;
  }
}

export async function startAppLogin(): Promise<{ code: string; secret: string }> {
  // Housekeeping: drop expired pairings (cheap, few rows).
  const old = await prisma.appSetting.findMany({ where: { key: { startsWith: PREFIX } }, select: { key: true, updatedAt: true } });
  const stale = old.filter((r) => Date.now() - r.updatedAt.getTime() > APP_LOGIN_TTL_MS).map((r) => r.key);
  if (stale.length) await prisma.appSetting.deleteMany({ where: { key: { in: stale } } });

  const code = Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  const secret = randomBytes(32).toString("hex");
  const row: Row = { secretHash: sha(secret), createdAt: Date.now(), userId: null };
  await prisma.appSetting.create({ data: { key: PREFIX + code, value: JSON.stringify(row) } });
  return { code, secret };
}

/** Is the code waiting for confirmation? (for the confirm page) */
export async function appLoginState(code: string): Promise<"pending" | "confirmed" | "invalid"> {
  const r = await read(code);
  return !r ? "invalid" : r.userId ? "confirmed" : "pending";
}

export async function confirmAppLogin(code: string, userId: string): Promise<boolean> {
  const r = await read(code);
  if (!r || r.userId) return false;
  await prisma.appSetting.update({
    where: { key: PREFIX + code },
    data: { value: JSON.stringify({ ...r, userId }) },
  });
  return true;
}

/**
 * Poll from the app. Confirmed + right secret → a new database session (the
 * pairing is consumed). Returns the token + expiry for the cookie.
 */
export async function claimAppLogin(
  code: string,
  secret: string,
  days = SESSION_DAYS
): Promise<{ state: "pending" } | { state: "invalid" } | { state: "ok"; token: string; expires: Date }> {
  const r = await read(code);
  if (!r) return { state: "invalid" };
  const a = Buffer.from(sha(secret), "hex");
  const b = Buffer.from(r.secretHash, "hex");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return { state: "invalid" };
  if (!r.userId) return { state: "pending" };
  const del = await prisma.appSetting.deleteMany({ where: { key: PREFIX + code } });
  if (del.count === 0) return { state: "invalid" }; // claimed by a parallel poll
  const token = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + days * 86_400_000);
  await prisma.session.create({ data: { sessionToken: token, userId: r.userId, expires } });
  return { state: "ok", token, expires };
}
