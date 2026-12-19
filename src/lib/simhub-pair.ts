/**
 * Pairing of the CAS Community SimHub plugin with a CLS account - the "device
 * code" flow (like connecting a TV to Netflix):
 *
 *   1. plugin   POST /api/simhub/pair/start -> device_code (secret, stays in the
 *               plugin) + user_code ("ABCD-EFGH", shown in SimHub) + verify_url
 *   2. driver   opens verify_url (/simhub/pair?code=ABCD-EFGH), is signed in via
 *               Discord, checks the code matches SimHub, clicks Confirm
 *   3. plugin   POST /api/simhub/pair/poll {device_code} every few seconds ->
 *               {status:"approved", token, iracing_id, name} ONCE, then gone
 *
 * The token is the driver's personal race-logger token (minted if he has none;
 * an existing one is reused so his Race Logger keeps working). The proof of who
 * he is = his CLS login, never an iRacing id the plugin claims.
 *
 * In memory only (one standalone Next process): a pending pairing lives 10 min.
 * Pure-ish: no "use server" (API routes import it).
 */
import { randomBytes, randomInt } from "crypto";

export const PAIR_TTL_MS = 10 * 60 * 1000;
export const PAIR_POLL_S = 3;
const MAX_PENDING = 2000;
const PER_IP_10MIN = 30;
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export type PairStatus = "pending" | "approved" | "denied";

export type Pairing = {
  deviceCode: string;
  userCode: string;
  client: string;
  createdAt: number;
  expiresAt: number;
  ip: string;
  status: PairStatus;
  token?: string;
  iracingId?: string | null;
  name?: string;
};

type Store = { byDevice: Map<string, Pairing>; byUser: Map<string, Pairing> };
const g = globalThis as unknown as { __simhubPair?: Store };
function store(): Store {
  if (!g.__simhubPair) g.__simhubPair = { byDevice: new Map(), byUser: new Map() };
  return g.__simhubPair;
}

function prune(s: Store, now: number) {
  for (const [k, p] of s.byDevice) {
    if (p.expiresAt < now) {
      s.byDevice.delete(k);
      s.byUser.delete(p.userCode);
    }
  }
}

/** "abcd efgh" / "ABCDEFGH" / "abcd-efgh" -> "ABCD-EFGH"; null if not a code. */
export function normUserCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const c = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (c.length !== 8 || [...c].some((ch) => !ALPHABET.includes(ch))) return null;
  return c.slice(0, 4) + "-" + c.slice(4);
}

function newUserCode(s: Store): string {
  for (;;) {
    let c = "";
    for (let i = 0; i < 8; i++) c += ALPHABET[randomInt(ALPHABET.length)];
    const code = c.slice(0, 4) + "-" + c.slice(4);
    if (!s.byUser.has(code)) return code;
  }
}

export function startPairing(
  ip: string,
  client: string,
  now: number = Date.now()
): { ok: true; pairing: Pairing } | { ok: false; error: string } {
  const s = store();
  prune(s, now);
  if (s.byDevice.size >= MAX_PENDING) return { ok: false, error: "Too many pairings in progress, try again later" };
  let fromIp = 0;
  for (const p of s.byDevice.values()) if (p.ip === ip && p.createdAt > now - 10 * 60 * 1000) fromIp++;
  if (fromIp >= PER_IP_10MIN) return { ok: false, error: "Too many pairings from this address, try again later" };
  const p: Pairing = {
    deviceCode: randomBytes(32).toString("base64url"),
    userCode: newUserCode(s),
    client: client.slice(0, 40) || "simhub",
    createdAt: now,
    expiresAt: now + PAIR_TTL_MS,
    ip,
    status: "pending",
  };
  s.byDevice.set(p.deviceCode, p);
  s.byUser.set(p.userCode, p);
  return { ok: true, pairing: p };
}

export function findByUserCode(code: string, now: number = Date.now()): Pairing | null {
  const s = store();
  prune(s, now);
  const n = normUserCode(code);
  return n ? s.byUser.get(n) ?? null : null;
}

/** Driver confirmed on the CLS page. Only a pending, unexpired pairing. */
export function approvePairing(
  code: string,
  who: { token: string; iracingId: string | null; name: string },
  now: number = Date.now()
): boolean {
  const p = findByUserCode(code, now);
  if (!p || p.status !== "pending") return false;
  p.status = "approved";
  p.token = who.token;
  p.iracingId = who.iracingId;
  p.name = who.name;
  return true;
}

export function denyPairing(code: string, now: number = Date.now()): boolean {
  const p = findByUserCode(code, now);
  if (!p || p.status !== "pending") return false;
  p.status = "denied";
  return true;
}

export type PollResult =
  | { status: "pending" }
  | { status: "expired" }
  | { status: "denied" }
  | { status: "approved"; token: string; iracing_id: string | null; name: string };

/** The plugin asks. An approved token is handed out ONCE, then forgotten. */
export function pollPairing(deviceCode: unknown, now: number = Date.now()): PollResult {
  const s = store();
  prune(s, now);
  if (typeof deviceCode !== "string") return { status: "expired" };
  const p = s.byDevice.get(deviceCode);
  if (!p) return { status: "expired" };
  if (p.status === "pending") return { status: "pending" };
  s.byDevice.delete(p.deviceCode);
  s.byUser.delete(p.userCode);
  if (p.status === "denied" || !p.token) return { status: "denied" };
  return { status: "approved", token: p.token, iracing_id: p.iracingId ?? null, name: p.name ?? "" };
}

export function clientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "unknown";
}

/** Tests only. */
export function _resetPairings() {
  g.__simhubPair = { byDevice: new Map(), byUser: new Map() };
}
