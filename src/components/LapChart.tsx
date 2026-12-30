"use client";

import { useState } from "react";

export type LapSeries = { name: string; time: string; speed: number[]; pedal: number[]; t: number[] };
type Labels = { speed: string; pedal: string; delta: string; distance: string; table: string };

const COLORS = ["#3987e5", "#d95926"]; // validated on the dark card surface
const W = 1000, L = 46, R = 12;

/** Speed, pedals and - for two laps - the time difference over the distance. One crosshair for all. */
/** `from` / `to`: only this part of the lap (metres, may reach over the line). */
export default function LapChart({ laps, length, labels, from = 0, to = length }: { laps: LapSeries[]; length: number; labels: Labels; from?: number; to?: number }) {
  const [at, setAt] = useState<number | null>(null);
  const n = laps[0].speed.length;
  const x = (i: number) => L + (i / (n - 1)) * (W - L - R);
  const delta = laps.length > 1 ? laps[0].t.map((t, i) => t - laps[1].t[i]) : null;
  const top = Math.ceil(Math.max(...laps.flatMap((l) => l.speed)) / 50) * 50;
  const dMax = delta ? Math.max(0.1, ...delta.map(Math.abs)) : 0;
  const dStep = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20].find((s) => dMax / s <= 2) ?? 50;
  const dTop = Math.ceil(dMax / dStep) * dStep;
  const range = (lo: number, hi: number, st: number) => Array.from({ length: Math.round((hi - lo) / st) + 1 }, (_, i) => lo + i * st);
  const panels = [
    { title: labels.speed, h: 260, lo: 0, hi: top, ticks: range(0, top, 50), rows: laps.map((l) => l.speed), fmt: (v: number) => v.toFixed(0) },
    { title: labels.pedal, h: 150, lo: -100, hi: 100, ticks: [-100, 0, 100], rows: laps.map((l) => l.pedal), fmt: (v: number) => v.toFixed(0) },
    ...(delta ? [{ title: labels.delta, h: 150, lo: -dTop, hi: dTop, ticks: range(-dTop, dTop, dStep), rows: [delta], fmt: (v: number) => (v > 0 ? "+" : "") + v.toFixed(dStep < 1 ? 1 : 0) }] : []),
  ];
  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    const b = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - b.left) / b.width) * W;
    setAt(Math.max(0, Math.min(n - 1, Math.round(((px - L) / (W - L - R)) * (n - 1)))));
  };
  const metre = (i: number) => {
    const m = from + (i / (n - 1)) * (to - from);
    return Math.round(m < 0 ? m + length : m > length ? m - length : m);
  };
  const step = Math.max(1, Math.round((n - 1) / 40));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm text-zinc-300">
        {laps.map((l, k) => (
          <span key={k} className="inline-flex items-center gap-2">
            <i className="inline-block h-0.5 w-5" style={{ background: COLORS[k] }} />
            {l.name} <b className="tabular-nums text-zinc-100">{l.time}</b>
          </span>
        ))}
      </div>
      <div className="min-h-10 text-xs tabular-nums text-zinc-400" aria-live="off">
        {at !== null && (
          <>
            <b className="text-zinc-200">{metre(at)} m</b>
            {laps.map((l, k) => (
              <span key={k} className="ml-4 inline-flex items-center gap-1.5">
                <i className="inline-block h-0.5 w-3" style={{ background: COLORS[k] }} />
                {l.speed[at].toFixed(0)} km/h · {l.pedal[at] > 0 ? "+" : ""}{l.pedal[at]} %
              </span>
            ))}
            {delta && <span className="ml-4 text-zinc-200">{delta[at] > 0 ? "+" : ""}{delta[at].toFixed(3)} s</span>}
          </>
        )}
      </div>
      {panels.map((p, pi) => {
        const y = (v: number) => 8 + (1 - (v - p.lo) / (p.hi - p.lo)) * (p.h - 16);
        return (
          <figure key={pi} className="space-y-1">
            <figcaption className="text-xs text-zinc-400">{p.title}</figcaption>
            <svg viewBox={`0 0 ${W} ${p.h}`} className="block w-full touch-pan-y" role="img" aria-label={p.title} onPointerMove={move} onPointerLeave={() => setAt(null)}>
              <rect x={0} y={0} width={W} height={p.h} fill="transparent" />
              {p.ticks.map((v) => (
                <g key={v}>
                  <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke={v === 0 && p.lo < 0 ? "#71717a" : "#27272a"} strokeWidth={1} />
                  <text x={L - 8} y={y(v) + 4} textAnchor="end" fontSize={12} fill="#a1a1aa">{p.fmt(v)}</text>
                </g>
              ))}
              {p.rows.map((row, k) => (
                <polyline key={k} fill="none" stroke={pi === 2 ? "#d4d4d8" : COLORS[k]} strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke"
                  points={row.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ")} />
              ))}
              {at !== null && <line x1={x(at)} x2={x(at)} y1={0} y2={p.h} stroke="#a1a1aa" strokeWidth={1} />}
            </svg>
          </figure>
        );
      })}
      <div className="flex justify-between pl-[4.6%] text-xs text-zinc-500"><span>{metre(0)}</span><span>{labels.distance}</span><span>{metre(n - 1)}</span></div>
      <details className="text-xs text-zinc-400">
        <summary className="cursor-pointer">{labels.table}</summary>
        <div className="mt-2 max-h-80 overflow-auto">
          <table className="w-full tabular-nums">
            <thead><tr className="text-left"><th className="pr-3">m</th>{laps.map((l, k) => <th key={k} className="pr-3" colSpan={2}>{l.name}: km/h, %</th>)}{delta && <th>± s</th>}</tr></thead>
            <tbody>
              {laps[0].speed.map((_, i) => i).filter((i) => i % step === 0).map((i) => (
                <tr key={i} className="border-t border-zinc-800">
                  <td className="pr-3">{metre(i)}</td>
                  {laps.flatMap((l, k) => [<td key={k + "v"}>{l.speed[i].toFixed(0)}</td>, <td key={k + "p"} className="pr-3">{l.pedal[i]}</td>])}
                  {delta && <td>{delta[i].toFixed(3)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
