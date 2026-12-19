import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { findByUserCode, normUserCode } from "@/lib/simhub-pair";
import { confirmSimhubPairing, denySimhubPairing } from "@/lib/actions/simhub-pair";
import { pageMetadata } from "@/lib/og";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  title: "Connect SimHub Plugin",
  description: "Connect the CAS Community SimHub plugin with your CLS account.",
  url: "/simhub/pair",
});

const box = "space-y-3 rounded border border-zinc-800 bg-zinc-900 p-4";

const RESULTS: Record<string, { text: string; good: boolean }> = {
  ok: { text: "Connected. SimHub picks it up within a few seconds - you can close this page.", good: true },
  denied: { text: "Cancelled. Nothing was connected.", good: false },
  expired: { text: "This code is no longer valid (10 minutes). Click “Connect to CLS” in SimHub again.", good: false },
  noiracing: { text: "Your CLS profile has no iRacing ID yet. Add it on your profile first, then try again.", good: false },
  error: { text: "That did not work. Please try again.", good: false },
};

export default async function SimhubPairPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; result?: string }>;
}) {
  const sp = await searchParams;
  const code = normUserCode(sp.code ?? "");
  const session = await auth();
  if (!session?.user?.id) {
    const back = "/simhub/pair" + (code ? `?code=${encodeURIComponent(code)}` : "");
    redirect(`/api/auth/signin?callbackUrl=${encodeURIComponent(back)}`);
  }
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { iracingMemberId: true, raceLoggerToken: true },
  });
  const result = sp.result ? RESULTS[sp.result] : undefined;
  const pairing = code ? findByUserCode(code) : null;
  const pending = pairing?.status === "pending";

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Connect the SimHub plugin</h1>
        <p className="mt-2 text-sm text-zinc-400">
          Lets the <Link href="/simhub" className="text-orange-400 hover:text-orange-300">CAS Community SimHub plugin</Link>{" "}
          send your pit stop data (tire wear, fresh or used set) to CLS, for the live stream.
        </p>
      </div>

      {result && (
        <div className={`rounded border p-3 text-sm ${result.good ? "border-emerald-700 bg-emerald-950 text-emerald-200" : "border-amber-700 bg-amber-950 text-amber-200"}`}>
          {result.text}
        </div>
      )}

      {!result && !code && (
        <form className={box} method="get">
          <label className="block text-sm text-zinc-300" htmlFor="code">Code shown in SimHub</label>
          <input id="code" name="code" placeholder="ABCD-EFGH" autoComplete="off"
            className="w-40 rounded border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono uppercase tracking-widest" />
          <button className="ml-2 rounded bg-orange-500 px-4 py-2 text-sm font-semibold text-zinc-950 hover:bg-orange-400">Next</button>
        </form>
      )}

      {!result && code && !pending && (
        <div className={box}>
          <p className="text-sm text-zinc-300">
            The code <span className="font-mono">{code}</span> is unknown or no longer valid (it lasts 10 minutes).
            Click &ldquo;Connect to CLS&rdquo; in SimHub again.
          </p>
        </div>
      )}

      {!result && pending && (
        <div className={box}>
          <p className="text-sm text-zinc-300">Does SimHub show this code?</p>
          <p className="font-mono text-3xl font-bold tracking-widest text-orange-300">{code}</p>
          {user?.iracingMemberId ? (
            <p className="text-sm text-zinc-400">
              The plugin will send data for your iRacing ID{" "}
              <strong className="text-zinc-200">{user.iracingMemberId}</strong> only.
              {user.raceLoggerToken && " It uses the same key as your Race Logger."}
            </p>
          ) : (
            <p className="text-sm text-amber-300">
              Your CLS profile has no iRacing ID yet - add it on your{" "}
              <Link href="/profile" className="underline">profile</Link> first.
            </p>
          )}
          <p className="text-[11px] text-zinc-500">
            Only confirm a code you see in YOUR SimHub right now. Somebody else&apos;s code would let
            their plugin send in your name.
          </p>
          <div className="flex gap-3">
            <form action={confirmSimhubPairing}>
              <input type="hidden" name="code" value={code ?? ""} />
              <button disabled={!user?.iracingMemberId}
                className="rounded bg-orange-500 px-4 py-2 text-sm font-semibold text-zinc-950 hover:bg-orange-400 disabled:opacity-40">
                Yes, connect
              </button>
            </form>
            <form action={denySimhubPairing}>
              <input type="hidden" name="code" value={code ?? ""} />
              <button className="rounded border border-zinc-700 px-4 py-2 text-sm hover:bg-zinc-800">No, cancel</button>
            </form>
          </div>
        </div>
      )}

      <p className="text-[11px] text-zinc-500">
        Disconnect any time: SimHub &rarr; CAS Community &rarr; Disconnect, or create a new key on the{" "}
        <Link href="/race-logger" className="text-orange-400 hover:text-orange-300">Race Logger</Link> page
        (that also cuts off the Race Logger until you paste the new key there).
      </p>
    </div>
  );
}
