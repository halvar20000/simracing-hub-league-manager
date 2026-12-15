import { NextResponse, type NextRequest } from "next/server";
import { claimAppLogin, normaliseCode, startAppLogin } from "@/lib/app-login";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * iPhone app sign-in hand-off (see src/lib/app-login.ts).
 * POST {}                → { code, secret }   start a pairing
 * POST { code, secret }  → { state }          poll; "ok" also sets the session cookie
 */
export async function POST(req: NextRequest) {
  let body: { code?: string; secret?: string } = {};
  try {
    body = await req.json();
  } catch {
    /* empty body = start */
  }
  const noStore = { "Cache-Control": "no-store" };
  if (!body.code) {
    const p = await startAppLogin();
    return NextResponse.json(p, { headers: noStore });
  }
  const code = normaliseCode(body.code);
  if (!code || typeof body.secret !== "string" || !/^[0-9a-f]{64}$/.test(body.secret))
    return NextResponse.json({ state: "invalid" }, { status: 400, headers: noStore });
  const r = await claimAppLogin(code, body.secret);
  if (r.state !== "ok") return NextResponse.json({ state: r.state }, { headers: noStore });

  const secure = req.nextUrl.protocol === "https:";
  const res = NextResponse.json({ state: "ok" }, { headers: noStore });
  res.cookies.set(`${secure ? "__Secure-" : ""}authjs.session-token`, r.token, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    expires: r.expires,
  });
  return res;
}
