import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth, signIn } from "@/auth";
import { appLoginState, confirmAppLogin, formatCode, normaliseCode } from "@/lib/app-login";
import { SubmitWithSpinner } from "@/components/SubmitWithSpinner";

export const metadata: Metadata = { title: "App-Anmeldung", robots: { index: false } };
export const dynamic = "force-dynamic";

const card = "mx-auto max-w-md space-y-4 rounded-xl border border-zinc-800 bg-zinc-900/80 p-5 text-sm text-zinc-300";
const btn = "rounded bg-indigo-600 px-5 py-2.5 font-medium text-white hover:bg-indigo-500";

/**
 * Browser side of the iPhone app sign-in (src/lib/app-login.ts): sign in here,
 * then confirm the code the app shows. Works in any browser, even another device.
 */
export default async function AppLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; done?: string; app?: string }>;
}) {
  const sp = await searchParams;
  const code = normaliseCode(sp.code);
  /** Set by the native app: keep it through the steps, offer the way back. */
  const app = sp.app === "1" ? "&app=1" : "";
  const session = await auth();
  const userId = session?.user?.id;

  if (sp.done === "1")
    return (
      <div className={card}>
        <h1 className="font-display text-lg font-bold text-zinc-100">✓ Angemeldet</h1>
        <p>Die App ist jetzt angemeldet. Du kannst dieses Fenster schließen und zur CAS-App zurückkehren.</p>
        <p className="text-zinc-500">The app is signed in now — close this window and go back to the CAS app.</p>
        {app && (
          <a href="cascommunity://login" className={`inline-block ${btn}`}>
            Zurück zur App
          </a>
        )}
      </div>
    );

  if (!code)
    return (
      <div className={card}>
        <h1 className="font-display text-lg font-bold text-zinc-100">App-Anmeldung</h1>
        <p>Gib den Code ein, den dir die CAS-App anzeigt.</p>
        {sp.code && <p className="text-red-400">Dieser Code ist ungültig.</p>}
        <form method="get" className="flex gap-2">
          <input
            name="code"
            autoComplete="off"
            autoCapitalize="characters"
            placeholder="ABCD-EFGH"
            className="w-40 rounded border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono uppercase tracking-widest text-zinc-100"
          />
          <button type="submit" className={btn}>
            Weiter
          </button>
        </form>
      </div>
    );

  const state = await appLoginState(code);
  if (state !== "pending")
    return (
      <div className={card}>
        <h1 className="font-display text-lg font-bold text-zinc-100">Code abgelaufen</h1>
        <p>
          Der Code {formatCode(code)} ist abgelaufen oder wurde schon benutzt. Tippe in der App noch einmal auf
          „Mit Discord anmelden“.
        </p>
      </div>
    );

  if (!userId)
    return (
      <div className={card}>
        <h1 className="font-display text-lg font-bold text-zinc-100">App-Anmeldung</h1>
        <p>
          Melde dich hier mit Discord an, danach bestätigst du den Code{" "}
          <b className="font-mono text-zinc-100">{formatCode(code)}</b>.
        </p>
        <form
          action={async () => {
            "use server";
            await signIn("discord", { redirectTo: `/app-login?code=${code}${app}` });
          }}
        >
          <SubmitWithSpinner label="Mit Discord anmelden" className={btn} />
        </form>
      </div>
    );

  return (
    <div className={card}>
      <h1 className="font-display text-lg font-bold text-zinc-100">App-Anmeldung</h1>
      <p>
        Die CAS-App mit dem Code <b className="font-mono text-zinc-100">{formatCode(code)}</b> als{" "}
        <b className="text-zinc-100">{session?.user?.name ?? "dich"}</b> anmelden?
      </p>
      <p className="text-zinc-500">Nur bestätigen, wenn der Code gerade in deiner App angezeigt wird.</p>
      <form
        action={async () => {
          "use server";
          const s = await auth();
          if (!s?.user?.id) redirect(`/app-login?code=${code}${app}`);
          const ok = await confirmAppLogin(code, s.user.id);
          redirect(ok ? `/app-login?done=1${app}` : `/app-login?code=${code}${app}`);
        }}
      >
        <SubmitWithSpinner label="Ja, App anmelden" className={btn} />
      </form>
    </div>
  );
}
