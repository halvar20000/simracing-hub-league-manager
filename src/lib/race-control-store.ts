/**
 * Live Race Control messages from iCASControl, for the drivers' SimHub plugin.
 *
 * The steward's iCASControl POSTs every line it types into the iRacing chat
 * for the drivers (RC message to all, private notice to one car, penalty,
 * warning) to POST /api/race-control/message. The CAS SimHub plugin on each
 * driver's PC polls GET /api/overlay/race-control with the SubSessionID it
 * sees and its own car number / iRacing id, and shows them on the driver's
 * dash or overlay (also in VR, where the iRacing chat is hard to read).
 *
 * CLS is only the bridge: no tunnel from the drivers to whoever runs iCAS.
 *
 * Deliberately IN MEMORY like the live pit store: only interesting for the
 * hours of a race, no schema change; a redeploy clears it. One Next.js
 * standalone process on the Hetzner box = one Map is the whole store.
 *
 * Private messages are NOT secret (decision 2026-12-19, Thomas): a reader
 * asking with a car number / iRacing id gets that car's private lines. They
 * are race-control notices ("you used all fast repairs"), nothing personal.
 */

export const RC_KEEP_MS = 6 * 60 * 60 * 1000; // 6 h — longer than any CAS race
export const RC_MAX_MESSAGES = 5000;
/** Per sender and hour. Auto Steward blue-flag lines in a full IEC field can
 *  be a few hundred; this only stops a broken client from flooding. */
export const RC_MAX_PER_HOUR = 1500;
export const RC_MAX_TEXT = 300;

export const RC_KINDS = ["message", "private", "penalty", "warning", "clear", "caution", "test"] as const;
export type RcKind = (typeof RC_KINDS)[number];

export type RcMessage = {
  id: number;
  receivedAt: string;
  subsessionId: number;
  sessionNum: number | null;
  tSession: number | null;
  kind: RcKind;
  /** null = for everybody; else the car the line is about / meant for. */
  carNumber: string | null;
  /** iRacing customer id of the driver in that car, when iCAS knew it. */
  custId: number | null;
  /** Driver name as iCAS had it (for "#14 Max Mustermann: DRIVE THROUGH"). */
  driver: string | null;
  /** true = only for that car (iRacing "/14 text"); false = everybody sees it. */
  private: boolean;
  text: string;
  /** Who sent it: the CLS user behind the token ("Thomas Herbrig"). */
  sender: string;
  senderId: string;
};

type Store = { nextId: number; msgs: RcMessage[] };

const g = globalThis as unknown as { __rcStore?: Store };
function store(): Store {
  if (!g.__rcStore) g.__rcStore = { nextId: 1, msgs: [] };
  return g.__rcStore;
}

// ---------------------------------------------------------------------------
// Validation — every field checked, anything unexpected dropped.
// ---------------------------------------------------------------------------

function num(v: unknown, min: number, max: number): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN;
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}

function int(v: unknown, min: number, max: number): number | null {
  const n = num(v, min, max);
  return n === null ? null : Math.trunc(n);
}

function str(v: unknown, max: number): string | null {
  if (typeof v !== "string" && typeof v !== "number") return null;
  // strip control characters; keep it one line
  const s = String(v).replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, max);
  return s || null;
}

/** Car numbers as iRacing shows them: "7", "07", "123". */
export function cleanCarNumber(v: unknown): string | null {
  const s = str(v, 8);
  if (!s) return null;
  const t = s.replace(/^#/, "");
  return /^\d{1,3}$/.test(t) ? t : null;
}

export type ParsedRc = Omit<RcMessage, "id" | "receivedAt" | "sender" | "senderId">;

/** Body: {subsession_id, session_num?, messages: [{kind, text, car?, cust_id?,
 *  driver?, private?, t_session?}]} — or a single message instead of the list. */
export function parseRcBody(
  body: unknown
): { ok: true; messages: ParsedRc[] } | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "JSON object expected" };
  const b = body as Record<string, unknown>;
  const subsessionId = int(b.subsession_id, 1, 1e12);
  if (subsessionId === null) return { ok: false, error: "subsession_id missing" };
  const sessionNum = int(b.session_num, 0, 99);
  const list = Array.isArray(b.messages) ? b.messages : [b];
  if (list.length === 0) return { ok: false, error: "no messages" };
  if (list.length > 50) return { ok: false, error: "at most 50 messages per request" };

  const out: ParsedRc[] = [];
  for (const raw of list) {
    if (!raw || typeof raw !== "object") return { ok: false, error: "message must be an object" };
    const m = raw as Record<string, unknown>;
    const kind = typeof m.kind === "string" && (RC_KINDS as readonly string[]).includes(m.kind)
      ? (m.kind as RcKind) : null;
    if (!kind) return { ok: false, error: `kind must be one of ${RC_KINDS.join(", ")}` };
    const text = str(m.text, RC_MAX_TEXT);
    if (!text) return { ok: false, error: "text missing" };
    const carNumber = cleanCarNumber(m.car);
    const isPrivate = kind === "private" || m.private === true;
    if (isPrivate && !carNumber) return { ok: false, error: "a private message needs a car" };
    out.push({
      subsessionId,
      sessionNum: int(m.session_num, 0, 99) ?? sessionNum,
      tSession: num(m.t_session, 0, 1e6),
      kind,
      carNumber,
      custId: int(m.cust_id, 1, 1e9),
      driver: str(m.driver, 80),
      private: isPrivate,
      text,
    });
  }
  return { ok: true, messages: out };
}

function prune(s: Store, nowMs: number) {
  const cutoff = nowMs - RC_KEEP_MS;
  if (s.msgs.length && Date.parse(s.msgs[0].receivedAt) < cutoff) {
    s.msgs = s.msgs.filter((x) => Date.parse(x.receivedAt) >= cutoff);
  }
  if (s.msgs.length > RC_MAX_MESSAGES) s.msgs = s.msgs.slice(-RC_MAX_MESSAGES);
}

export function addRcMessages(
  who: { userId: string; name: string },
  msgs: ParsedRc[],
  nowMs: number = Date.now()
): { ok: true; ids: number[] } | { ok: false; error: string } {
  const s = store();
  prune(s, nowMs);
  const hourAgo = nowMs - 60 * 60 * 1000;
  const recent = s.msgs.filter((x) => x.senderId === who.userId && Date.parse(x.receivedAt) >= hourAgo).length;
  if (recent + msgs.length > RC_MAX_PER_HOUR) return { ok: false, error: "Too many messages in the last hour" };
  const ids: number[] = [];
  for (const m of msgs) {
    const row: RcMessage = {
      ...m,
      id: s.nextId++,
      receivedAt: new Date(nowMs).toISOString(),
      sender: who.name,
      senderId: who.userId,
    };
    s.msgs.push(row);
    ids.push(row.id);
  }
  return { ok: true, ids };
}

/** Messages for one driver, oldest first: everything public of that hosted
 *  session plus the private lines for his car number or iRacing id. Without
 *  car / custId only the public ones. */
export function listRcMessages(
  opts: { subsessionId: number; afterId?: number; carNumber?: string | null; custId?: number | null; maxAgeMs?: number },
  nowMs: number = Date.now()
): RcMessage[] {
  const s = store();
  prune(s, nowMs);
  const cutoff = nowMs - (opts.maxAgeMs ?? RC_KEEP_MS);
  return s.msgs.filter((x) => {
    if (x.subsessionId !== opts.subsessionId) return false;
    if (Date.parse(x.receivedAt) < cutoff) return false;
    if (opts.afterId != null && x.id <= opts.afterId) return false;
    if (!x.private) return true;
    // exact string: "07" and "7" are two different cars in iRacing
    if (opts.carNumber && x.carNumber && x.carNumber === opts.carNumber) return true;
    if (opts.custId && x.custId && x.custId === opts.custId) return true;
    return false;
  });
}

/** Tests only. */
export function _resetRcMessages() {
  g.__rcStore = { nextId: 1, msgs: [] };
}
