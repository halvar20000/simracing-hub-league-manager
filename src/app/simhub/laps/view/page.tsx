import Link from "next/link";
import type { Metadata } from "next";
import { requireAuth } from "@/lib/auth-helpers";
import { getCrLang } from "@/lib/i18n/cas-rating-lang";
import { LAP_DICTS, fmtLap, nice } from "@/lib/i18n/simhub-laps";
import BrakeZones from "@/components/BrakeZones";
import LapChart from "@/components/LapChart";
import { brakePlaces, trackShape, windowSeries } from "@/lib/brake-zones";
import { lapSeries, lapTeam, listLaps, loadLap, mateOf, parseSlot, privateDrivers, slotKey, type SimLap } from "@/lib/simhub-laps";

export const metadata: Metadata = { title: "Lap" };
export const dynamic = "force-dynamic";

/** One lap with its braking zones; a team mate's lap together with mine when I have one. */
export default async function LapViewPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requireAuth();
  const sp = await searchParams;
  const { lang } = await getCrLang(sp.lang);
  const t = LAP_DICTS[lang];
  const slot = parseSlot(sp.track, sp.car, sp.wet);
  const owner = typeof sp.owner === "string" && sp.owner !== me.id ? sp.owner : null;
  const mate = owner ? await mateOf(me.id!, owner) : null;
  const mine = slot ? await loadLap(me.id!, slot) : null;
  const theirs = slot && mate ? await loadLap(mate.userId, slot) : null;
  const back = <Link href={owner ? "/simhub/team" : "/simhub/laps"} className="text-sm text-orange-400 hover:text-orange-300">← {t.back}</Link>;
  if (!slot || (owner ? !theirs : !mine)) return <div className="space-y-4">{back}<p className="text-sm text-zinc-400">{t.notFound}</p></div>;
  const show = (name: string, l: SimLap) => ({ name, time: fmtLap(l.lapTime), ...lapSeries(l) });
  const laps = [...(mine ? [show(t.you, mine)] : []), ...(theirs && mate ? [show(mate.name, theirs)] : [])];
  const length = (mine ?? theirs)!.length;
  const zoneLaps: [string, SimLap][] = [...(mine ? [[t.you, mine] as [string, SimLap]] : []), ...(theirs && mate ? [[mate.name, theirs] as [string, SimLap]] : [])];
  const places = brakePlaces(zoneLaps[0][1], zoneLaps[1]?.[1]);
  const compared = zoneLaps.length > 1 && places.some((p) => p.delta !== null);
  const windows = places.map((p) => (compared ? zoneLaps : zoneLaps.slice(0, 1)).map(([name, l]) => ({ name, time: fmtLap(l.lapTime), ...windowSeries(l, length, p.from, p.to) })));
  const others = mine ? await matesWithLap(me.id!, slotKey(slot)) : [];
  const q = `/simhub/laps/view?track=${slot.track}&car=${slot.car}&wet=${slot.wet ? 1 : 0}`;
  const labels = { speed: t.speed, pedal: t.pedal, distance: t.distance, table: t.table };
  return (
    <div className="space-y-4">
      {back}
      <h1 className="text-2xl font-bold">{nice(slot.track)} · {nice(slot.car)} · {slot.wet ? t.wet : t.dry}</h1>
      {others.length > 0 && (
        <nav className="flex flex-wrap items-center gap-2 text-sm" aria-label={t.compareWith}>
          <span className="text-zinc-400">{t.compareWith}</span>
          {[{ id: "", name: t.onlyMine, time: "" }, ...others].map((o) => (
            <Link key={o.id} href={o.id ? `${q}&owner=${o.id}` : q} aria-current={(owner ?? "") === o.id ? "page" : undefined}
              className={`rounded border px-3 py-1 ${(owner ?? "") === o.id ? "border-[#ff6b35] text-orange-400" : "border-zinc-700 hover:bg-zinc-800"}`}>
              {o.name}{o.time && <span className="ml-2 tabular-nums text-zinc-400">{o.time}</span>}
            </Link>
          ))}
        </nav>
      )}
      <BrakeZones places={places} windows={windows} shape={trackShape(zoneLaps[0][1], 420, 340, 34)} length={length} lang={lang} refName={compared ? zoneLaps[1][0] : null} />
      <h2 className="text-lg font-semibold">{t.wholeLap}</h2>
      <div className="rounded border border-zinc-800 bg-zinc-900 p-4">
        <LapChart laps={laps} length={length} labels={{ ...labels, delta: t.delta.replace("{ref}", mate?.name ?? "") }} />
      </div>
    </div>
  );
}

/** Team mates who share a lap in this slot, fastest first (nobody when I am not in the team). */
async function matesWithLap(me: string, slot: string) {
  const team = await lapTeam();
  if (!team.has(me)) return [];
  const [laps, priv] = await Promise.all([listLaps(null), privateDrivers()]);
  return laps
    .filter((l) => slotKey(l.slot) === slot && l.userId !== me && team.has(l.userId) && !priv.has(l.userId))
    .sort((a, b) => a.lapTime - b.lapTime)
    .map((l) => ({ id: l.userId, name: team.get(l.userId)!.name, time: fmtLap(l.lapTime) }));
}
