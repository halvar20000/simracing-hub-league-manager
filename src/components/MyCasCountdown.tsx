"use client";

import { useEffect, useState } from "react";

/** Live countdown to a race start ("2T 4h" / "3h 12m" / "läuft gerade"). */
export default function MyCasCountdown({
  startIso,
  endIso,
  lang,
  prefix,
  liveLabel,
}: {
  startIso: string;
  endIso: string;
  lang: "de" | "en";
  prefix: string;
  liveLabel: string;
}) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  if (now == null) return null;
  const start = Date.parse(startIso);
  const end = Date.parse(endIso);
  if (now >= start && now < end)
    return <span className="font-semibold text-red-400">● {liveLabel}</span>;
  if (now >= end) return null;
  const ms = start - now;
  const d = Math.floor(ms / 86_400_000);
  const h = Math.floor((ms % 86_400_000) / 3_600_000);
  const m = Math.max(1, Math.ceil((ms % 3_600_000) / 60_000));
  const dayUnit = lang === "de" ? "T" : "d";
  const txt = d > 0 ? `${d}${dayUnit} ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m`;
  return (
    <span>
      {prefix} <b className="tabular-nums text-zinc-100">{txt}</b>
    </span>
  );
}
