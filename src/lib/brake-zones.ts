/**
 * Braking zones of a stored lap (src/lib/simhub-laps.ts), alone or against a
 * second lap of the same track and car. Pure, tested in
 * scripts/lm_test_brake_zones.ts.
 *
 * The pedal is relative: -1 = the hardest THIS driver brakes, so two drivers'
 * brake pressures are never compared. The reasons follow the same rules as the
 * plugin's race engineer (LapEngineer.cs), plus slowIn / fastIn: arrived slower / faster.
 */
import type { SimLap } from "@/lib/simhub-laps";

const BRAKE = -0.15; // pedal below = braking
const GAS = 0.5; // pedal above = back on the throttle
const COAST = 0.05; // |pedal| below = rolling, neither pedal (light trail braking is not)
const JOIN_M = 40; // two brake touches closer than this without throttle between = one zone
const MIN_DROP = 10; // km/h: less is a lift, not a braking zone

export type Zone = {
  brakeM: number; // where the braking begins, metres after the line
  brakeLen: number; // m on the brake
  entryKmh: number;
  minKmh: number;
  minM: number;
  gasM: number; // back on the throttle (> 50 %)
  coastS: number; // s with neither pedal between the first brake and the throttle
  dir: -1 | 0 | 1; // bend at the slowest point: +1 right, -1 left
};
export type Reason = "brakeEarly" | "brakeLate" | "slowMid" | "gasLate" | "brakedLater" | "fastMid" | "gasEarly" | "slowIn" | "fastIn";
export type Place = {
  num: number;
  a: Zone | null; // the lap looked at; null = does not brake here
  b: Zone | null; // the lap it is compared with
  delta: number | null; // s, + = a loses here; all places together = the gap of the two laps
  why: { code: Reason; amount: number } | null; // km/h for slowMid / fastMid / slowIn / fastIn, else m
  from: number; // window for the detail chart, metres; may be < 0 or > length
  to: number;
};

const mod = (i: number, n: number) => ((i % n) + n) % n;

/** Seconds from the line to every cell (n + 1 values). Real times when the lap has them, else from the speeds. */
export function lapTimes(lap: SimLap): number[] {
  if (lap.time) return [...lap.time, lap.lapTime];
  const ds = lap.length / lap.speed.length;
  const c = [0];
  for (const v of lap.speed) c.push(c[c.length - 1] + ds / v);
  const k = lap.lapTime / c[c.length - 1]; // the speeds are rounded: end exactly at the lap time
  return c.map((x) => x * k);
}

/** Value at a (fractional, unlimited) cell. */
function at(s: number[], x: number): number {
  const i = Math.floor(x), n = s.length;
  const p = s[mod(i, n)];
  return p + (s[mod(i + 1, n)] - p) * (x - i);
}

/** Times over a lap boundary: cell n + 5 = lap time + time of cell 5. */
function timeAt(c: number[], x: number): number {
  const n = c.length - 1;
  const laps = Math.floor(x / n), r = x - laps * n, i = Math.min(n - 1, Math.floor(r));
  return laps * c[n] + c[i] + (c[i + 1] - c[i]) * (r - i);
}

type Span = { s: number; e: number }; // cells, first and one after the last braking cell

function measure(lap: SimLap, span: Span, limit: number): Zone {
  const { pedal, speed, curv } = lap;
  const n = speed.length, ds = lap.length / n;
  // the exact crossing between two cells
  const p0 = pedal[mod(span.s - 1, n)], p1 = pedal[mod(span.s, n)];
  const start = p0 > BRAKE ? span.s - 1 + (p0 - BRAKE) / (p0 - p1) : span.s;
  let gas = span.e;
  while (gas < limit && pedal[mod(gas, n)] <= GAS) gas++;
  let slow = span.s;
  for (let i = span.s; i <= gas; i++) if (speed[mod(i, n)] < speed[mod(slow, n)]) slow = i;
  let coastS = 0;
  for (let i = span.s; i < gas; i++) if (Math.abs(pedal[mod(i, n)]) < COAST) coastS += ds / speed[mod(i, n)];
  // the bend is where the car turns most between the brake and the throttle
  let turn = 0;
  for (let i = span.s; i <= gas; i++) turn += curv[mod(i, n)] * ds;
  return {
    brakeM: start * ds,
    brakeLen: (span.e - start) * ds,
    entryKmh: at(speed, start) * 3.6,
    minKmh: speed[mod(slow, n)] * 3.6,
    minM: slow * ds,
    gasM: gas * ds,
    coastS,
    dir: Math.abs(turn) < 0.1 ? 0 : turn > 0 ? 1 : -1,
  };
}

function spans(lap: SimLap): Span[] {
  const { pedal, speed } = lap;
  const n = pedal.length, ds = lap.length / n;
  // begin on a straight, so that no zone is cut by the start of the search
  const from = speed.reduce((m, v, i) => (pedal[i] > GAS && (pedal[m] <= GAS || v > speed[m]) ? i : m), 0);
  const out: Span[] = [];
  for (let i = from; i < from + n; i++) {
    if (pedal[mod(i, n)] > BRAKE) continue;
    const s = i;
    while (i < from + n && pedal[mod(i, n)] <= BRAKE) i++;
    const last = out[out.length - 1];
    let gas = false;
    if (last) for (let j = last.e; j < s; j++) gas ||= pedal[mod(j, n)] > GAS;
    if (last && !gas && (s - last.e) * ds < JOIN_M) last.e = i;
    else out.push({ s, e: i });
  }
  return out;
}

/** All braking zones in driving order from the line. */
export function brakeZones(lap: SimLap): Zone[] {
  const n = lap.speed.length;
  const sp = spans(lap);
  return sp
    .map((s, i) => measure(lap, s, i + 1 < sp.length ? sp[i + 1].s : sp[0].s + n))
    .filter((z) => z.entryKmh - z.minKmh >= MIN_DROP)
    .map((z) => {
      const d = Math.floor(z.brakeM / lap.length) * lap.length;
      return { ...z, brakeM: z.brakeM - d, minM: z.minM - d, gasM: z.gasM - d };
    })
    .sort((x, y) => x.brakeM - y.brakeM);
}

/** Several zones of one lap that are ONE for the other driver. */
function merge(zs: Zone[]): Zone | null {
  if (!zs.length) return null;
  const slow = zs.reduce((m, z) => (z.minKmh < m.minKmh ? z : m));
  const last = zs[zs.length - 1];
  return { ...zs[0], brakeLen: zs.reduce((s, z) => s + z.brakeLen, 0), coastS: zs.reduce((s, z) => s + z.coastS, 0), minKmh: slow.minKmh, minM: slow.minM, dir: slow.dir, gasM: last.gasM };
}

const shift = (z: Zone, d: number): Zone => ({ ...z, brakeM: z.brakeM + d, minM: z.minM + d, gasM: z.gasM + d });

/** The braking zones of `a`, against `b` when given (a rebuilt track of another length is not compared). */
export function brakePlaces(a: SimLap, b?: SimLap | null): Place[] {
  const L = a.length;
  if (b && Math.abs(b.length / L - 1) > 0.02) b = null;
  const scale = b ? L / b.length : 1;
  type Item = { side: "a" | "b"; z: Zone };
  const items: Item[] = [
    ...brakeZones(a).map((z): Item => ({ side: "a", z })),
    ...(b ? brakeZones(b).map((z): Item => ({ side: "b", z: { ...z, brakeM: z.brakeM * scale, minM: z.minM * scale, gasM: z.gasM * scale } })) : []),
  ].sort((x, y) => x.z.brakeM - y.z.brakeM);
  if (!items.length) return [];
  // the same bend: both brake before either is at its slowest point there (+ a little)
  type Group = { items: Item[]; end: number };
  const groups: Group[] = [];
  for (const it of items) {
    const g = groups[groups.length - 1];
    if (g && it.z.brakeM < g.end) { g.items.push(it); g.end = Math.max(g.end, it.z.minM); }
    else groups.push({ items: [it], end: it.z.minM + 10 });
  }
  // the first zone of one lap may lie just behind the line, the other's just before it
  if (groups.length > 1) {
    const last = groups[groups.length - 1];
    if (groups[0].items[0].z.brakeM + L < last.end) {
      const first = groups.shift()!;
      last.items.push(...first.items.map((i) => ({ ...i, z: shift(i.z, L) })));
    }
  }
  const places = groups.map((g, i) => {
    const za = merge(g.items.filter((x) => x.side === "a").map((x) => x.z));
    const zb = merge(g.items.filter((x) => x.side === "b").map((x) => x.z));
    const both = [za, zb].filter((z): z is Zone => !!z);
    return { num: i + 1, a: za, b: zb, first: Math.min(...both.map((z) => z.brakeM)), last: Math.max(...both.map((z) => z.gasM)) };
  });
  // every metre belongs to one place: 80 % of a straight to the braking at its end, 20 % to the bend before
  const cut = places.map((p, i) => {
    const q = places[(i + places.length - 1) % places.length];
    const prev = q.last - (i === 0 ? L : 0);
    return prev + 0.2 * (p.first - prev);
  });
  const ca = lapTimes(a), cb = b ? lapTimes(b) : null;
  const time = (c: number[], m: number) => timeAt(c, (m / L) * (c.length - 1));
  return places.map((p, i) => {
    const from = cut[i], to = i + 1 < places.length ? cut[i + 1] : cut[0] + L;
    const d = (x: number, y: number) => time(ca, y) - time(ca, x) - (time(cb!, y) - time(cb!, x));
    const delta = cb ? d(from, to) : null;
    const slowest = p.b?.minM ?? p.a?.minM ?? from;
    return {
      num: p.num, a: p.a, b: p.b, delta,
      why: delta === null || !p.a || !p.b ? null : reason(p.a, p.b, delta, d(from, slowest)),
      from: p.first - 120, to: p.last + 80,
    };
  });
}

function reason(a: Zone, b: Zone, delta: number, entry: number): Place["why"] {
  if (Math.abs(delta) < 0.02) return null;
  const brake = a.brakeM - b.brakeM, mid = a.minKmh - b.minKmh, gas = a.gasM - b.gasM, into = a.entryKmh - b.entryKmh;
  const s = Math.sign(delta), entryHalf = entry * s >= (delta - entry) * s;
  const r = (code: Reason, amount: number) => ({ code, amount });
  if (delta > 0) {
    if (entryHalf && brake <= -8) return r("brakeEarly", -brake);
    if (mid <= -3) return brake >= 8 && into > -4 ? r("brakeLate", brake) : r("slowMid", -mid);
    if (gas >= 10) return r("gasLate", gas);
    if (brake <= -8) return r("brakeEarly", -brake);
    if (into <= -4) return r("slowIn", -into);
  } else {
    if (entryHalf && brake >= 8) return r("brakedLater", brake);
    if (mid >= 3) return r("fastMid", mid);
    if (gas <= -10) return r("gasEarly", -gas);
    if (brake >= 8) return r("brakedLater", brake);
    if (into >= 4) return r("fastIn", into);
  }
  return null;
}

/** Part of a lap for the detail chart; t = seconds since `from`. */
export function windowSeries(lap: SimLap, length: number, from: number, to: number, points = 200) {
  const n = lap.speed.length, c = lapTimes(lap);
  const speed: number[] = [], pedal: number[] = [], t: number[] = [];
  const x0 = (from / length) * n, t0 = timeAt(c, x0);
  for (let i = 0; i <= points; i++) {
    const x = x0 + ((((to - from) * i) / points) / length) * n;
    speed.push(Math.round(at(lap.speed, x) * 36) / 10);
    pedal.push(Math.round(at(lap.pedal, x) * 100));
    t.push(Math.round((timeAt(c, x) - t0) * 1000) / 1000);
  }
  return { speed, pedal, t };
}

/** The shape of the track from how the car turned: `points` x / y pairs from the line, fitted into w x h.
 *  Where north is, the lap does not tell. null = the lap does not close. */
export function trackShape(lap: SimLap, w: number, h: number, pad: number, points = 400): { x: number; y: number }[] | null {
  const n = lap.curv.length, ds = lap.length / n;
  const total = lap.curv.reduce((s, k) => s + k * ds, 0);
  const turns = Math.round(total / (2 * Math.PI)); // 0 = a figure of eight
  const fix = turns * 2 * Math.PI - total;
  if (Math.abs(fix) > 1) return null;
  const xs = [0], ys = [0];
  let a = 0;
  for (let i = 0; i < n; i++) {
    a += lap.curv[i] * ds + fix / n;
    xs.push(xs[i] + Math.sin(a) * ds);
    ys.push(ys[i] - Math.cos(a) * ds);
  }
  const ex = xs[n], ey = ys[n];
  if (Math.hypot(ex, ey) > 0.15 * lap.length) return null;
  for (let i = 0; i <= n; i++) { xs[i] -= (ex * i) / n; ys[i] -= (ey * i) / n; }
  // a long narrow track lies down when it gets clearly bigger that way
  const span = (s: number[]) => Math.max(...s) - Math.min(...s);
  const fit = (sx: number, sy: number) => Math.min((w - 2 * pad) / sx, (h - 2 * pad) / sy);
  if (fit(span(ys), span(xs)) > 1.15 * fit(span(xs), span(ys))) for (let i = 0; i <= n; i++) [xs[i], ys[i]] = [-ys[i], xs[i]];
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  const k = fit(span(xs), span(ys));
  const ox = (w - k * span(xs)) / 2, oy = (h - k * span(ys)) / 2;
  return Array.from({ length: points }, (_, i) => {
    const j = Math.floor((i / points) * n);
    return { x: Math.round((ox + k * (xs[j] - x0)) * 10) / 10, y: Math.round((oy + k * (ys[j] - y0)) * 10) / 10 };
  });
}

/** Pushes the numbers on the map apart until none covers another. */
export function spread(pts: { x: number; y: number }[], dist: number): { x: number; y: number }[] {
  const p = pts.map((q) => ({ ...q }));
  for (let round = 0; round < 60; round++) {
    let moved = false;
    for (let i = 0; i < p.length; i++)
      for (let j = i + 1; j < p.length; j++) {
        const dx = p[j].x - p[i].x || 0.01, dy = p[j].y - p[i].y, d = Math.hypot(dx, dy);
        if (d >= dist - 0.01) continue;
        const s = (dist - d) / 2 / d;
        p[i].x -= dx * s; p[i].y -= dy * s; p[j].x += dx * s; p[j].y += dy * s;
        moved = true;
      }
    if (!moved) break;
  }
  return p;
}
