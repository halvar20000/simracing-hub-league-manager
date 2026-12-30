import { NextResponse, type NextRequest } from "next/server";
import { claimAppLogin, formatCode, normaliseCode, startAppLogin } from "@/lib/app-login";
import { APP_SESSION_DAYS, NO_STORE } from "@/lib/app-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Native app sign-in (src/lib/app-auth.ts).
 * POST {}               → { code, label, secret, path }  open `path` in the browser
 * POST { code, secret } → { state }                      poll; "ok" carries the token once
 */
export async function POST(req: NextRequest) {
  let body: { code?: unknown; secret?: unknown } = {};
  try {
    body = (await req.json()) ?? {};
  } catch {
    /* empty body = start */
  }
  if (!body.code) {
    const p = await startAppLogin();
    return NextResponse.json(
      { ...p, label: formatCode(p.code), path: `/app-login?code=${p.code}&app=1` },
      { headers: NO_STORE }
    );
  }
  const code = typeof body.code === "string" ? normaliseCode(body.code) : null;
  if (!code || typeof body.secret !== "string" || !/^[0-9a-f]{64}$/.test(body.secret))
    return NextResponse.json({ state: "invalid" }, { status: 400, headers: NO_STORE });
  const r = await claimAppLogin(code, body.secret, APP_SESSION_DAYS);
  return NextResponse.json(r.state === "ok" ? { state: "ok", token: r.token } : { state: r.state }, {
    headers: NO_STORE,
  });
}
