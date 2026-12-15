"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Sign-in for the installed iPhone app (home-screen web app): the Discord
 * login cannot hand its cookie back into the app, so the app pairs with a
 * browser by code instead (src/lib/app-login.ts).
 */
export default function IosAppSignIn({ className }: { className?: string }) {
  const [pair, setPair] = useState<{ code: string; secret: string } | null>(null);
  const [state, setState] = useState<"idle" | "starting" | "waiting" | "expired" | "error">("idle");
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const onVis = useRef<(() => void) | null>(null);

  const stop = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    if (onVis.current) document.removeEventListener("visibilitychange", onVis.current);
    onVis.current = null;
  };
  useEffect(() => stop, []);

  const poll = async (p: { code: string; secret: string }) => {
    try {
      const r = await fetch("/api/app-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(p),
        cache: "no-store",
      });
      const j = (await r.json()) as { state: string };
      if (j.state === "ok") {
        stop();
        window.location.reload();
      } else if (j.state === "invalid") {
        stop();
        setPair(null);
        setState("expired");
        prepare();
      }
    } catch {
      /* offline for a moment: keep polling */
    }
  };

  // The pairing is fetched up front: iOS only lets a tap open a window
  // synchronously, not after an await. Renewed before it expires (10 min).
  const prepare = async () => {
    try {
      const r = await fetch("/api/app-login", { method: "POST", cache: "no-store" });
      setPair((await r.json()) as { code: string; secret: string });
      return true;
    } catch {
      return false;
    }
  };
  useEffect(() => {
    prepare();
    const id = setInterval(() => {
      if (!timer.current) prepare();
    }, 8 * 60_000);
    return () => clearInterval(id);
  }, []);

  const start = async () => {
    if (!pair) {
      setState("starting");
      if (!(await prepare())) setState("error");
      else setState("idle"); // ready now — next tap opens the window
      return;
    }
    const p = pair;
    window.open(`/app-login?code=${p.code}`, "_blank");
    setState("waiting");
    stop();
    timer.current = setInterval(() => poll(p), 2000);
    onVis.current = () => {
      if (document.visibilityState === "visible") poll(p);
    };
    document.addEventListener("visibilitychange", onVis.current);
  };

  const code = pair ? `${pair.code.slice(0, 4)}-${pair.code.slice(4)}` : "";

  if (state === "waiting" && pair)
    return (
      <div className="space-y-2 rounded-lg border border-zinc-700 bg-zinc-950/60 p-3 text-left text-sm text-zinc-300">
        <p>
          Melde dich im geöffneten Fenster mit Discord an und bestätige den Code{" "}
          <b className="font-mono text-base tracking-widest text-zinc-100">{code}</b>. Danach geht es hier automatisch
          weiter.
        </p>
        <p className="text-xs text-zinc-500">
          Kein Fenster aufgegangen? Öffne in Safari <b>league.simracing-hub.com/app-login</b>, melde dich an und gib den
          Code ein.
        </p>
        <button type="button" onClick={() => window.open(`/app-login?code=${pair.code}`, "_blank")} className="text-xs text-[#ff6b35] underline">
          Fenster erneut öffnen
        </button>
      </div>
    );

  return (
    <div className="space-y-1">
      <button type="button" onClick={start} disabled={state === "starting"} className={className}>
        {state === "starting" ? "…" : "Mit Discord anmelden"}
      </button>
      {state === "expired" && <p className="text-xs text-amber-400">Der Code ist abgelaufen – bitte noch einmal tippen.</p>}
      {state === "error" && <p className="text-xs text-red-400">Keine Verbindung – bitte noch einmal versuchen.</p>}
    </div>
  );
}
