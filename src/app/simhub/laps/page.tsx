import Link from "next/link";
import type { Metadata } from "next";
import { requireAuth } from "@/lib/auth-helpers";
import { getCrLang } from "@/lib/i18n/cas-rating-lang";
import { LAP_DICTS, fmtDay, fmtLap, nice } from "@/lib/i18n/simhub-laps";
import CrLangSwitch from "@/components/CrLangSwitch";
import ConfirmSubmit from "@/components/ConfirmSubmit";
import { deleteMyLap, shareMyLaps } from "@/lib/actions/simhub-laps";
import { lapTeam, listLaps, listTemplates, privateDrivers, slotKey } from "@/lib/simhub-laps";

export const metadata: Metadata = { title: "My Laps" };
export const dynamic = "force-dynamic";

export default async function MyLapsPage({ searchParams }: { searchParams: Promise<{ lang?: string | string[] }> }) {
  const me = await requireAuth();
  const { lang } = await getCrLang((await searchParams).lang);
  const t = LAP_DICTS[lang];
  const [laps, team, priv, templates] = await Promise.all([listLaps(me.id!), lapTeam(), privateDrivers(), listTemplates(me.id!)]);
  const inTeam = team.has(me.id!);
  const shared = !priv.has(me.id!);
  const td = "px-3 py-2 whitespace-nowrap";
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t.mine}</h1>
        <CrLangSwitch lang={lang} />
      </div>
      <p className="max-w-3xl text-sm text-zinc-400">{t.mineIntro} <Link href="/simhub" className="text-orange-400 hover:text-orange-300">{t.plugin}</Link></p>
      {inTeam && (
        <div className="flex flex-wrap items-center gap-3 rounded border border-zinc-800 bg-zinc-900 p-4 text-sm text-zinc-300">
          <span>{shared ? t.shareOn : t.shareOff}</span>
          <form action={shareMyLaps}>
            <input type="hidden" name="shared" value={shared ? "0" : "1"} />
            <button type="submit" className="rounded border border-zinc-700 px-3 py-1 hover:bg-zinc-800">{shared ? t.shareStop : t.shareStart}</button>
          </form>
          <Link href="/simhub/team" className="rounded bg-[#ff6b35] px-3 py-1 font-semibold text-zinc-950">{t.team}</Link>
        </div>
      )}
      {laps.length === 0 ? (
        <p className="text-sm text-zinc-400">{t.noneMine}</p>
      ) : (
        <div className="overflow-x-auto rounded border border-zinc-800">
          <table className="w-full text-sm">
            <thead className="bg-zinc-900 text-left text-xs text-zinc-400">
              <tr>{[t.track, t.car, t.cond, t.time, t.setup, t.fuel, t.temp, t.date, ""].map((h, i) => <th key={i} className="px-3 py-2">{h}</th>)}</tr>
            </thead>
            <tbody>
              {laps.map((l) => {
                const q = `track=${l.slot.track}&car=${l.slot.car}&wet=${l.slot.wet ? 1 : 0}`;
                const tpl = team.get(templates.get(slotKey(l.slot)) ?? "");
                return (
                  <tr key={slotKey(l.slot)} className="border-t border-zinc-800">
                    <td className={td}>{nice(l.slot.track)}{tpl && <div className="text-xs text-orange-400">{t.template}: {tpl.name}</div>}</td>
                    <td className={td}>{nice(l.slot.car)}</td>
                    <td className={td}>{l.meta?.wetness ? t.wetness[l.meta.wetness] : l.slot.wet ? t.wet : t.dry}</td>
                    <td className={`${td} font-semibold tabular-nums`}>{fmtLap(l.lapTime)}</td>
                    <td className={td}>{l.meta?.setup ? l.meta.setup + (l.meta.modified ? ` (${t.modified})` : "") : "–"}</td>
                    <td className={`${td} tabular-nums`}>{l.meta?.fuelL != null ? `${l.meta.fuelL.toFixed(1)} l` : "–"}</td>
                    <td className={`${td} tabular-nums`}>{l.meta?.trackC != null ? l.meta.trackC.toFixed(0) : "–"}</td>
                    <td className={`${td} tabular-nums`}>{fmtDay(l.meta?.at ?? "", lang)}</td>
                    <td className={td}>
                      <div className="flex items-center justify-end gap-3">
                        <Link href={`/simhub/laps/view?${q}`} className="text-orange-400 hover:text-orange-300">{t.view}</Link>
                        <form action={deleteMyLap}>
                          <input type="hidden" name="track" value={l.slot.track} />
                          <input type="hidden" name="car" value={l.slot.car} />
                          <input type="hidden" name="wet" value={l.slot.wet ? "1" : "0"} />
                          <ConfirmSubmit ask={t.delSure} className="text-zinc-400 hover:text-red-400">{t.del}</ConfirmSubmit>
                        </form>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
