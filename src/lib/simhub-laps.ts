/**
 * The driver's own reference laps for the plugin's pedal arrow ("CAS Pedal
 * Arrow"): ONE lap per driver + track + car, dry and wet separately. Setup,
 * fuel and temperature are stored with the lap for display, they never make a
 * second record.
 *
 * AppSetting rows `simlap:<userId>:<track>:<car>:<dry|wet>`, no schema change.
 * The pure parts are tested in scripts/lm_test_simhub_laps.ts.
 */
import { prisma } from "@/lib/prisma";

export const LAP_KEY = "simlap:";
export const MAX_BODY = 600_000; // Nordschleife 24h (25 km at 4 m) ≈ 135 kB
export const MAX_LAPS_PER_USER = 500;

export type LapSlot = { track: string; car: string; wet: boolean };
export type LapMeta = {
  setup: string;
  modified: boolean;
  fuelL: number | null;
  trackC: number | null;
  airC: number | null;
  wetness: number;
  custId: number;
  at: string;
};
export type SimLap = {
  v: 1;
  length: number;
  lapTime: number;
  speed: number[];
  pedal: number[];
  curv: number[];
  meta: LapMeta | null;
};

const NAME = /^[a-z0-9_-]{1,80}$/;

export function parseSlot(track: unknown, car: unknown, wet: unknown): LapSlot | null {
  if (typeof track !== "string" || typeof car !== "string" || !NAME.test(track) || !NAME.test(car)) return null;
  if (![true, false, "1", "0"].includes(wet as boolean | string)) return null;
  return { track, car, wet: wet === true || wet === "1" };
}

export function lapKey(userId: string, s: LapSlot): string {
  return `${LAP_KEY}${userId}:${s.track}:${s.car}:${s.wet ? "wet" : "dry"}`;
}

const num = (x: unknown, lo: number, hi: number): number | null =>
  typeof x === "number" && Number.isFinite(x) && x >= lo && x <= hi ? x : null;

function series(x: unknown, n: number, lo: number, hi: number): number[] | null {
  if (!Array.isArray(x) || x.length !== n) return null;
  return x.every((v) => num(v, lo, hi) !== null) ? (x as number[]) : null;
}

function parseMeta(x: unknown): LapMeta | null {
  if (!x || typeof x !== "object") return null;
  const m = x as Record<string, unknown>;
  const at = typeof m.at === "string" && !Number.isNaN(Date.parse(m.at)) ? m.at.slice(0, 40) : "";
  return {
    setup: typeof m.setup === "string" ? m.setup.slice(0, 120) : "",
    modified: m.modified === true,
    fuelL: num(m.fuelL, 0, 500),
    trackC: num(m.trackC, -40, 100),
    airC: num(m.airC, -40, 70),
    wetness: Math.round(num(m.wetness, 0, 7) ?? 0),
    custId: num(m.custId, 0, 1e12) ?? 0,
    at,
  };
}

/** A lap the plugin can drive by, only known fields; null = refused. */
export function parseLap(x: unknown): SimLap | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  const length = num(o.length, 200, 60_000);
  const lapTime = num(o.lapTime, 10, 3600);
  if (o.v !== 1 || length === null || lapTime === null || !Array.isArray(o.speed)) return null;
  const n = o.speed.length;
  if (n < 50 || n > 16_000) return null;
  const speed = series(o.speed, n, 0.01, 150);
  const pedal = series(o.pedal, n, -1, 1);
  const curv = series(o.curv, n, -10, 10);
  if (!speed || !pedal || !curv) return null;
  return { v: 1, length, lapTime, speed, pedal, curv, meta: parseMeta(o.meta) };
}

export function readLap(value: string | null | undefined): SimLap | null {
  if (!value) return null;
  try {
    return parseLap(JSON.parse(value));
  } catch {
    return null;
  }
}

/** The faster lap stays; a lap of another track length (track rebuilt) replaces the old one. */
export function shouldStore(old: SimLap | null, lap: SimLap): boolean {
  if (!old || Math.abs(old.length / lap.length - 1) > 0.02) return true;
  return lap.lapTime < old.lapTime;
}

export async function loadLap(userId: string, s: LapSlot): Promise<SimLap | null> {
  const row = await prisma.appSetting.findUnique({ where: { key: lapKey(userId, s) } });
  return readLap(row?.value);
}

/** Returns the lap time CLS holds afterwards, or "full". */
export async function storeLap(userId: string, s: LapSlot, lap: SimLap): Promise<{ stored: boolean; lapTime: number } | "full"> {
  const key = lapKey(userId, s);
  const row = await prisma.appSetting.findUnique({ where: { key } });
  const old = readLap(row?.value);
  if (old && !shouldStore(old, lap)) return { stored: false, lapTime: old.lapTime };
  if (!row && (await prisma.appSetting.count({ where: { key: { startsWith: `${LAP_KEY}${userId}:` } } })) >= MAX_LAPS_PER_USER)
    return "full";
  const value = JSON.stringify(lap);
  await prisma.appSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
  return { stored: true, lapTime: lap.lapTime };
}

export async function deleteLap(userId: string, s: LapSlot): Promise<void> {
  await prisma.appSetting.deleteMany({ where: { key: lapKey(userId, s) } });
}
