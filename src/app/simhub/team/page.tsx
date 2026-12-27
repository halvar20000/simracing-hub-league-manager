import Link from "next/link";
import type { Metadata } from "next";
import { requireAuth } from "@/lib/auth-helpers";
import { getCrLang } from "@/lib/i18n/cas-rating-lang";
import { LAP_DICTS, fmtDay, fmtLap, nice } from "@/lib/i18n/simhub-laps";
import CrLangSwitch from "@/components/CrLangSwitch";
import { chooseTemplate } from "@/lib/actions/simhub-laps";
import { lapTeam, listLaps, listTemplates, privateDrivers, slotKey, type LapInfo } from "@/lib/simhub-laps";

export const metadata: Metadata = { title: "Team Laps" };
export const dynamic = "force-dynamic";

export default async function TeamLapsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requireAuth();
  const sp = await searchParams;
  const { lang } = await getCrLang(sp.lang);
  const t = LAP_DICTS[lang];
  const team = await lapTeam();
  const head = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-bold">{t.team}</h1>
      <CrLangSwitch lang={lang} />
    </div>
  );
  const mine = <Link href="/simhub/laps" className="text-orange-400 hover:text-orange-300">{t.mine}</Link>;
  if (!team.has(me.id!)) return <div className="space-y-6">{head}<p className="text-sm text-zinc-400">{t.noTeam}</p>{mine}</div>;

  const [all, priv, templates] = await Promise.all([listLaps(null), privateDrivers(), listTemplates(me.id!)]);
  const laps = all.filter((l) => team.has(l.userId) && (l.userId === me.id || !priv.has(l.userId)));
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const track = one("track"), car = one("car");
  const groups = new Map<string, LapInfo[]>();
  for (const l of laps) {
    if ((track && l.slot.track !== track) || (car && l.slot.car !== car)) continue;
    const k = slotKey(l.slot);
    groups.set(k, [...(groups.get(k) ?? []), l]);
  }
  const uniq = (f: (l: LapInfo) => string) => [...new Set(laps.map(f))].sort();
  const td = "px-3 py-2 whitespace-nowrap";
  const select = "rounded border border-zinc-700 bg-zinc-900 px-2 py-1";
  return (
    <div className="space-y-6">
      {head}
      <p className="max-w-3xl text-sm text-zinc-400">{t.teamIntro}</p>
      {mine}
      {laps.length === 0 && <p className="text-sm text-zinc-400">{t.noneTeam}</p>}
      {laps.length > 0 && (
        <form method="get" className="flex flex-wrap items-center gap-3 text-sm">
          <label>{t.track} <select name="track" defaultValue={track} className={select}><option value="">{t.all}</option>{uniq((l) => l.slot.track).map((x) => <option key={x} value={x}>{nice(x)}</option>)}</select></label>
          <label>{t.car} <select name="car" defaultValue={car} className={select}><option value="">{t.all}</option>{uniq((l) => l.slot.car).map((x) => <option key={x} value={x}>{nice(x)}</option>)}</select></label>
          <button type="submit" className="rounded border border-zinc-700 px-3 py-1 hover:bg-zinc-800">{t.filter}</button>
        </form>
      )}
      {[...groups.entries()].map(([k, rows]) => {
        const s = rows[0].slot;
        const active = templates.get(k);
        const hidden = (owner: string) => (
          <>
            <input type="hidden" name="track" value={s.track} />
            <input type="hidden" name="car" value={s.car} />
            <input type="hidden" name="wet" value={s.wet ? "1" : "0"} />
            <input type="hidden" name="owner" value={owner} />
          </>
        );
        return (
          <section key={k} className="space-y-2">
            <h2 className="text-lg font-semibold">{nice(s.track)} · {nice(s.car)} · {s.wet ? t.wet : t.dry}</h2>
            <div className="overflow-x-auto rounded border border-zinc-800">
              <table className="w-full text-sm">
                <thead className="bg-zinc-900 text-left text-xs text-zinc-400">
                  <tr>{[t.driver, t.time, t.gap, t.setup, t.fuel, t.temp, t.cond, t.date, ""].map((h, i) => <th key={i} className="px-3 py-2">{h}</th>)}</tr>
                </thead>
                <tbody>
                  {rows.map((l) => {
                    const own = l.userId === me.id;
                    return (
                      <tr key={l.userId} className={`border-t border-zinc-800 ${own ? "bg-zinc-900" : ""}`}>
                        <td className={td}>{team.get(l.userId)!.name}{own && ` (${t.you})`}<div className="text-xs text-zinc-500">{team.get(l.userId)!.teams.join(", ")}</div></td>
                        <td className={`${td} font-semibold tabular-nums`}>{fmtLap(l.lapTime)}</td>
                        <td className={`${td} tabular-nums`}>{l === rows[0] ? "–" : `+${(l.lapTime - rows[0].lapTime).toFixed(3)}`}</td>
                        <td className={td}>{l.meta?.setup ? l.meta.setup + (l.meta.modified ? ` (${t.modified})` : "") : "–"}</td>
                        <td className={`${td} tabular-nums`}>{l.meta?.fuelL != null ? `${l.meta.fuelL.toFixed(1)} l` : "–"}</td>
                        <td className={`${td} tabular-nums`}>{l.meta?.trackC != null ? l.meta.trackC.toFixed(0) : "–"}</td>
                        <td className={td}>{l.meta?.wetness ? t.wetness[l.meta.wetness] : "–"}</td>
                        <td className={`${td} tabular-nums`}>{fmtDay(l.meta?.at ?? "", lang)}</td>
                        <td className={td}>
                          <div className="flex items-center justify-end gap-3">
                            <Link href={`/simhub/laps/view?track=${s.track}&car=${s.car}&wet=${s.wet ? 1 : 0}${own ? "" : `&owner=${l.userId}`}`} className="text-orange-400 hover:text-orange-300">
                              {!own && rows.some((r) => r.userId === me.id) ? t.compare : t.view}
                            </Link>
                            {!own && (active === l.userId ? (
                              <form action={chooseTemplate}>{hidden("")}<button type="submit" title={t.using} className="rounded border border-[#ff6b35] px-2 py-0.5 text-orange-400 hover:bg-zinc-800">✓ {t.stop}</button></form>
                            ) : (
                              <form action={chooseTemplate}>{hidden(l.userId)}<button type="submit" className="rounded border border-zinc-700 px-2 py-0.5 hover:bg-zinc-800">{t.use}</button></form>
                            ))}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
    </div>
  );
}
