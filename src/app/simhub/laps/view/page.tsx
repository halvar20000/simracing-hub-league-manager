import Link from "next/link";
import type { Metadata } from "next";
import { requireAuth } from "@/lib/auth-helpers";
import { getCrLang } from "@/lib/i18n/cas-rating-lang";
import { LAP_DICTS, fmtLap, nice } from "@/lib/i18n/simhub-laps";
import LapChart from "@/components/LapChart";
import { lapSeries, loadLap, mateOf, parseSlot, type SimLap } from "@/lib/simhub-laps";

export const metadata: Metadata = { title: "Lap" };
export const dynamic = "force-dynamic";

/** One lap; a team mate's lap together with mine when I have one. */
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
  return (
    <div className="space-y-4">
      {back}
      <h1 className="text-2xl font-bold">{nice(slot.track)} · {nice(slot.car)} · {slot.wet ? t.wet : t.dry}</h1>
      <div className="rounded border border-zinc-800 bg-zinc-900 p-4">
        <LapChart laps={laps} length={(theirs ?? mine)!.length} labels={{ speed: t.speed, pedal: t.pedal, delta: t.delta.replace("{ref}", mate?.name ?? ""), distance: t.distance, table: t.table }} />
      </div>
    </div>
  );
}
