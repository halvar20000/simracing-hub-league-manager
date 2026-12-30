"use client";

import { useState } from "react";
import LapChart, { type LapSeries } from "@/components/LapChart";
import { spread, type Place, type Zone } from "@/lib/brake-zones";
import type { CrLang } from "@/lib/i18n/cas-rating";
import { LAP_DICTS } from "@/lib/i18n/simhub-laps";

const LOSS = "#f59e0b", GAIN = "#22c55e", PLAIN = "#a1a1aa";

/** Braking zones of a lap: map, table, and the chosen zone enlarged. With `refName` against a second lap. */
export default function BrakeZones({ places, windows, shape, length, lang, refName }: {
  places: Place[]; windows: LapSeries[][]; shape: { x: number; y: number }[] | null; length: number; lang: CrLang; refName: string | null;
}) {
  const t = LAP_DICTS[lang];
  const worst = (f: (p: Place) => number) => places.reduce((m, p, i) => (f(p) > f(places[m]) ? i : m), 0);
  const first = places.length ? worst((p) => (refName ? p.delta ?? 0 : p.a?.coastS ?? 0)) : 0;
  const [sel, setSel] = useState(first);
  if (!places.length) return <p className="text-sm text-zinc-400">{t.zNone}</p>;

  const num = (v: number, d: number) => (lang === "de" ? v.toFixed(d).replace(".", ",") : v.toFixed(d));
  const signed = (v: number, d: number) => {
    const s = num(Math.abs(v), d);
    return (Number(Math.abs(v).toFixed(d)) === 0 ? "±" : v > 0 ? "+" : "−") + s;
  };
  const metres = (m: number) => `${Math.round(m >= length ? m - length : m)} m`;
  const tone = (p: Place) => (p.delta === null || Math.abs(p.delta) < 0.02 ? PLAIN : p.delta > 0 ? LOSS : GAIN);
  const cell = (p: Place, f: (z: Zone) => number, show: (v: number) => string, d = 0) => {
    if (!p.a) return "–";
    return <>{show(f(p.a))}{refName && p.b && <div className="text-xs text-zinc-400">({signed(f(p.a) - f(p.b), d)})</div>}</>;
  };
  const why = (p: Place) =>
    !p.a ? t.zMe : refName && !p.b ? `${refName} ${t.zNo}` : p.why ? t.why[p.why.code].replace("{x}", String(Math.round(p.why.amount))) : "";
  const spot = (p: Place) => {
    const m = (p.a ?? p.b)!.minM / length;
    return shape![Math.floor((m - Math.floor(m)) * shape!.length)];
  };
  const spots = shape ? spread(places.map(spot), 27) : [];
  const p = places[sel];
  const top = places[first];
  const td = "px-2 py-2 align-top whitespace-nowrap tabular-nums";
  const heads = [t.zone, ...(refName ? [t.zTime] : []), t.zBrake, t.zEntry, t.zLen, t.zMin, t.zCoast, t.zGas];
  const roll = top.a?.coastS ?? 0;
  return (
    <section className="space-y-4">
      <h2 className="text-lg font-semibold">{t.zones}</h2>
      <p className="max-w-3xl text-sm text-zinc-400">{refName ? t.zonesVs.replace("{ref}", refName) : t.zonesSolo}</p>
      {refName ? (top.delta ?? 0) >= 0.02 && (
        <p className="text-sm text-zinc-200">{t.most} {t.mostLost} {t.zone} {top.num}: <b className="tabular-nums" style={{ color: LOSS }}>{signed(top.delta!, 2)} s</b>{why(top) && ` – ${why(top)}`}</p>
      ) : roll >= 0.3 && (
        <p className="text-sm text-zinc-200">{t.mostRoll} {t.zone} {top.num}: <b className="tabular-nums" style={{ color: LOSS }}>{num(roll, 1)} s</b></p>
      )}
      <div className={`grid gap-4 ${shape ? "xl:grid-cols-[380px_minmax(0,1fr)]" : ""}`}>
        {shape && (
          <figure className="mx-auto w-full max-w-md self-start rounded border border-zinc-800 bg-zinc-900 p-2">
            <svg viewBox="0 0 420 340" className="block w-full" role="group" aria-label={t.zones}>
              <polygon points={shape.map((q) => `${q.x},${q.y}`).join(" ")} fill="none" stroke="#52525b" strokeWidth={6} strokeLinejoin="round" />
              <rect x={shape[0].x - 5} y={shape[0].y - 5} width={10} height={10} fill="#fafafa" stroke="#18181b" strokeWidth={2}><title>{t.start}</title></rect>
              {places.map((q, i) => {
                const s = spots[i];
                return (
                  <g key={i} onClick={() => setSel(i)} className="cursor-pointer">
                    <title>{`${t.zone} ${q.num}`}</title>
                    <circle cx={s.x} cy={s.y} r={20} fill="transparent" />
                    <circle cx={s.x} cy={s.y} r={12} fill={i === sel ? tone(q) : "#18181b"} stroke={tone(q)} strokeWidth={2.5} />
                    <text x={s.x} y={s.y + 4.5} textAnchor="middle" fontSize={13} fontWeight={700} fill={i === sel ? "#18181b" : "#fafafa"}>{q.num}</text>
                  </g>
                );
              })}
            </svg>
            <figcaption className="px-1 text-xs text-zinc-500">□ {t.start}. {t.mapNote}</figcaption>
          </figure>
        )}
        <div className="overflow-x-auto self-start rounded border border-zinc-800">
          <table className="w-full text-sm">
            <thead className="bg-zinc-900 text-left text-xs text-zinc-400"><tr>{heads.map((h) => <th key={h} className="px-2 py-2 align-bottom">{h}</th>)}</tr></thead>
            <tbody>
              {places.map((q, i) => {
                const z = (q.a ?? q.b)!;
                return (
                  <tr key={i} onClick={() => setSel(i)} className={`cursor-pointer border-t border-zinc-800 ${i === sel ? "bg-zinc-800" : "hover:bg-zinc-900"}`}>
                    <td className="px-2 py-2 align-top">
                      <button type="button" aria-pressed={i === sel} className="whitespace-nowrap font-semibold">{q.num}{z.dir !== 0 && <span className="ml-2 font-normal text-zinc-400">{z.dir > 0 ? t.right : t.left}</span>}</button>
                    </td>
                    {refName && (
                      <td className="px-2 py-2 align-top">
                        <b className="whitespace-nowrap tabular-nums" style={{ color: tone(q) }}>{q.delta === null ? "–" : `${signed(q.delta, 2)} s`}</b>
                        <div className="min-w-32 text-xs text-zinc-400">{why(q)}</div>
                      </td>
                    )}
                    <td className={td}>{cell(q, (x) => x.brakeM, metres)}</td>
                    <td className={td}>{cell(q, (x) => x.entryKmh, (v) => `${v.toFixed(0)} km/h`)}</td>
                    <td className={td}>{cell(q, (x) => x.brakeLen, (v) => `${v.toFixed(0)} m`)}</td>
                    <td className={td}>{cell(q, (x) => x.minKmh, (v) => `${v.toFixed(0)} km/h`)}</td>
                    <td className={td}>{cell(q, (x) => x.coastS, (v) => `${num(v, 1)} s`, 1)}</td>
                    <td className={td}>{cell(q, (x) => x.gasM, metres)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <div className="rounded border border-zinc-800 bg-zinc-900 p-4">
        <h3 className="mb-2 font-semibold">{t.zone} {p.num}</h3>
        <LapChart key={sel} laps={windows[sel]} length={length} from={p.from} to={p.to} labels={{ speed: t.speed, pedal: t.pedal, delta: t.zDelta.replace("{ref}", refName ?? ""), distance: t.distance, table: t.table }} />
      </div>
    </section>
  );
}
