import Link from "next/link";
import type { Metadata } from "next";
import { auth, signIn } from "@/auth";
import { prisma } from "@/lib/prisma";
import { loadMyCas, type MyRace, type MyTodo } from "@/lib/my-cas";
import { getCrLang } from "@/lib/i18n/cas-rating-lang";
import { crHref, type CrLang } from "@/lib/i18n/cas-rating";
import { MY_CAS_DICTS, type MyCasDict } from "@/lib/i18n/my-cas";
import { fmtCr } from "@/components/CasRatingCard";
import CrLangSwitch from "@/components/CrLangSwitch";
import MyCasCountdown from "@/components/MyCasCountdown";
import FrameAwareSignIn from "@/components/FrameAwareSignIn";
import { SubmitWithSpinner } from "@/components/SubmitWithSpinner";
import { submitRsvpAction, toggleDeclineAction } from "@/lib/actions/rsvp";
import { resolveLogoUrl } from "@/lib/discord-rsvp-embed";

export const metadata: Metadata = { title: "Mein CAS" };
export const dynamic = "force-dynamic";

const card = "rounded-xl border border-zinc-800 bg-zinc-900/80 p-4";
const h2 = "mb-2 font-display text-[11px] font-semibold uppercase tracking-widest text-zinc-500";

function fmtStart(iso: string, lang: CrLang) {
  return new Date(iso).toLocaleString(lang === "de" ? "de-DE" : "en-GB", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Berlin",
  });
}

function fmtLeft(min: number | null, lang: CrLang) {
  if (min == null) return "";
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h >= 24) return lang === "de" ? `${Math.floor(h / 24)} T ${h % 24} h` : `${Math.floor(h / 24)}d ${h % 24}h`;
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
}

async function SignedOut({ lang, t }: { lang: CrLang; t: MyCasDict }) {
  return (
    <div className="mx-auto max-w-md space-y-5 py-8 text-center text-sm text-zinc-300">
      <div className="flex justify-end">
        <CrLangSwitch lang={lang} />
      </div>
      <img src="/icons/icon-192.png" alt="" width={88} height={88} className="mx-auto h-22 w-22 rounded-2xl border border-zinc-800" />
      <h1 className="font-display text-2xl font-bold text-zinc-100">{t.signInTitle}</h1>
      <p className="text-zinc-400">{t.signInText}</p>
      <FrameAwareSignIn
        path="/me"
        label={t.signInNewTab}
        className="inline-block rounded bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-500"
      >
        <form
          action={async () => {
            "use server";
            await signIn("discord", { redirectTo: "/me" });
          }}
        >
          <SubmitWithSpinner label={t.signIn} className="rounded bg-indigo-600 px-5 py-2.5 font-medium text-white hover:bg-indigo-500" />
        </form>
      </FrameAwareSignIn>
      <p>
        <Link href="/app" className="text-[#ff6b35] hover:underline">
          {t.installHint} →
        </Link>
      </p>
    </div>
  );
}

function RsvpButtons({ race, t }: { race: MyRace; t: MyCasDict }) {
  const { rsvp } = race;
  if (!rsvp.enabled) return null;
  if (rsvp.closed)
    return <p className="mt-3 text-xs text-zinc-500">{t.rsvpClosed}{rsvp.status ? ` · ${label(rsvp.status, t)}` : ""}</p>;
  if (rsvp.mode === "DECLINE_ONLY") {
    const declined = rsvp.status === "DECLINED";
    return (
      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-zinc-400">{declined ? t.rsvpDeclined : t.rsvpDeclineOnly}</span>
        <form action={toggleDeclineAction}>
          <input type="hidden" name="roundId" value={race.roundId} />
          <SubmitWithSpinner
            label={declined ? t.rsvpUndecline : t.rsvpDeclineBtn}
            className={
              declined
                ? "rounded-lg border border-emerald-700 bg-emerald-950/40 px-3 py-2 text-sm font-medium text-emerald-200"
                : "rounded-lg border border-red-800 bg-red-950/40 px-3 py-2 text-sm font-medium text-red-200"
            }
          />
        </form>
      </div>
    );
  }
  const opts = [
    { s: "ACCEPTED", l: t.rsvpAccept, on: "bg-emerald-500 text-zinc-950", off: "border border-emerald-800 bg-emerald-950/40 text-emerald-200" },
    { s: "TENTATIVE", l: t.rsvpTentative, on: "bg-amber-500 text-zinc-950", off: "border border-amber-800 bg-amber-950/40 text-amber-200" },
    { s: "DECLINED", l: t.rsvpDecline, on: "bg-red-500 text-zinc-50", off: "border border-red-800 bg-red-950/40 text-red-200" },
  ] as const;
  return (
    <div className="mt-3">
      <div className="mb-1.5 text-xs text-zinc-400">{t.rsvpQuestion}</div>
      <div className="grid grid-cols-3 gap-2">
        {opts.map((o) => (
          <form key={o.s} action={submitRsvpAction}>
            <input type="hidden" name="roundId" value={race.roundId} />
            <input type="hidden" name="status" value={o.s} />
            <SubmitWithSpinner
              label={o.l}
              className={`w-full rounded-lg px-2 py-2.5 text-sm font-semibold ${rsvp.status === o.s ? o.on : o.off}`}
            />
          </form>
        ))}
      </div>
    </div>
  );
}

function label(s: string, t: MyCasDict) {
  return s === "ACCEPTED" ? t.rsvpAccept : s === "DECLINED" ? t.rsvpDecline : t.rsvpTentative;
}

function TodoRow({ todo, t, lang }: { todo: MyTodo; t: MyCasDict; lang: CrLang }) {
  const text =
    todo.kind === "report"
      ? todo.minutesLeft != null
        ? t.todoReport(todo.round, fmtLeft(todo.minutesLeft, lang))
        : t.todoReportOpen(todo.round)
      : todo.kind === "invite"
        ? t.todoInvite(todo.league)
        : todo.kind === "pending"
          ? t.todoPending(todo.season)
          : todo.kind === "rsvp"
            ? t.todoRsvp(todo.round)
            : t.todoWaitlist(todo.season, todo.place);
  const icon = { report: "⚠️", invite: "✉️", pending: "⏳", rsvp: "🗳️", waitlist: "🕒" }[todo.kind];
  const external = todo.href.startsWith("http");
  const cls = "flex items-center gap-3 border-t border-zinc-800 py-2.5 first:border-t-0 hover:text-[#ff6b35]";
  const body = (
    <>
      <span aria-hidden="true">{icon}</span>
      <span className="flex-1">{text}</span>
      <span className="text-zinc-600">›</span>
    </>
  );
  return external ? (
    <a href={todo.href} target="_blank" rel="noopener noreferrer" className={cls}>
      {body}
    </a>
  ) : (
    <Link href={todo.href} className={cls}>
      {body}
    </Link>
  );
}

export default async function MyCasPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string | string[] }>;
}) {
  const { lang: langParam } = await searchParams;
  const { lang } = await getCrLang(langParam);
  const t = MY_CAS_DICTS[lang];
  const session = await auth();
  if (!session?.user?.id) return <SignedOut lang={lang} t={t} />;

  const me = await loadMyCas(prisma, session.user.id);
  const f = (v: number) => fmtCr(v, lang);
  const [next, ...later] = me.races;

  return (
    <div className="mx-auto max-w-xl space-y-4 text-sm text-zinc-300">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {me.image ? (
            <img src={me.image} alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded-full border border-zinc-700" />
          ) : null}
          <div className="min-w-0">
            <div className="text-xs text-zinc-500">{t.title}</div>
            <h1 className="truncate font-display text-xl font-bold text-zinc-100">{t.hello(me.name)}</h1>
          </div>
        </div>
        <CrLangSwitch lang={lang} />
      </div>

      {me.live && (
        <a
          href={me.live.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-3 rounded-xl border border-red-800/70 bg-red-950/40 px-4 py-3 text-red-100 hover:bg-red-950/70"
        >
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-500" />
          </span>
          <span className="flex-1 font-medium">{t.liveBanner(me.live.label)}</span>
          <span className="text-xs font-semibold uppercase">{t.watch} ›</span>
        </a>
      )}

      {/* CAS Rating */}
      <Link href={crHref("/rating", lang)} className={`${card} block hover:border-zinc-700`}>
        <div className="flex items-center gap-4">
          <img src="/logos/cas-rating-96.png" alt="" width={56} height={56} className="h-14 w-14 shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="text-xs text-zinc-500">{t.crTitle}</div>
            <div className="flex items-baseline gap-2">
              <span className="font-display text-4xl font-bold tabular-nums text-zinc-50">{f(me.cr.rating)}</span>
              {me.cr.delta != null && Math.abs(me.cr.delta) >= 0.05 && (
                <span className={`text-sm font-semibold tabular-nums ${me.cr.delta > 0 ? "text-emerald-400" : "text-red-400"}`}>
                  {me.cr.delta > 0 ? "▲" : "▼"} {f(Math.abs(me.cr.delta))}
                </span>
              )}
            </div>
            <div className="text-xs text-zinc-400">
              {me.cr.place != null ? t.crRank(me.cr.place, me.cr.rankedCount) : t.crUnranked}
            </div>
          </div>
          <span className="text-zinc-600">›</span>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-lg bg-zinc-950 p-2">
            <div className="text-[10px] uppercase tracking-wide text-zinc-500">{t.crPerf}</div>
            <div className="font-semibold tabular-nums text-zinc-100">{f(me.cr.performance)}</div>
          </div>
          <div className="rounded-lg bg-zinc-950 p-2">
            <div className="text-[10px] uppercase tracking-wide text-zinc-500">{t.crAtt}</div>
            <div className="font-semibold tabular-nums text-zinc-100">{f(me.cr.attendance)} %</div>
          </div>
          <div className="rounded-lg bg-zinc-950 p-2">
            <div className="text-[10px] uppercase tracking-wide text-zinc-500">{t.crRacesLabel}</div>
            <div className="font-semibold tabular-nums text-zinc-100">{me.cr.races}</div>
          </div>
        </div>
      </Link>

      {/* To-dos */}
      {me.todos.length > 0 && (
        <section className={`${card} border-amber-800/60`}>
          <h2 className={h2}>{t.todos}</h2>
          <div>
            {me.todos.map((todo, i) => (
              <TodoRow key={i} todo={todo} t={t} lang={lang} />
            ))}
          </div>
        </section>
      )}

      {/* Next race */}
      <section className={card}>
        <h2 className={h2}>{t.nextRace}</h2>
        {next ? (
          <div>
            <Link href={next.href} className="flex items-start gap-3 hover:text-[#ff6b35]">
              {next.leagueLogoUrl && (
                <img src={resolveLogoUrl(next.leagueLogoUrl) ?? next.leagueLogoUrl} alt="" className="h-10 w-10 shrink-0 object-contain" />
              )}
              <div className="min-w-0 flex-1">
                <div className="text-xs text-zinc-500">
                  {next.leagueName} · R{next.roundNumber}
                </div>
                <div className="text-lg font-semibold leading-tight text-zinc-100">
                  {next.track}
                  {next.trackConfig ? <span className="text-sm font-normal text-zinc-400"> · {next.trackConfig}</span> : null}
                </div>
                <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-zinc-400">
                  <span>{fmtStart(next.startIso, lang)}</span>
                  <MyCasCountdown startIso={next.startIso} endIso={next.endIso} lang={lang} prefix={t.startsIn} liveLabel={t.liveNow} />
                </div>
              </div>
            </Link>
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              {next.teamName && <span className="rounded bg-zinc-800 px-2 py-1">{t.team}: {next.teamName}</span>}
              {next.car && <span className="rounded bg-zinc-800 px-2 py-1">{t.car}: {next.car}</span>}
              {next.startNumber && <span className="rounded bg-zinc-800 px-2 py-1">{t.number} {next.startNumber}</span>}
            </div>
            <RsvpButtons race={next} t={t} />
            {next.stream && (
              <a
                href={next.stream.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-2 text-sm text-violet-300 hover:text-violet-200"
              >
                📺 {t.watchStream} · {fmtStart(next.stream.atIso, lang).split(", ").pop()}
              </a>
            )}
            {later.length > 0 && (
              <div className="mt-4 border-t border-zinc-800 pt-3">
                <div className="mb-1 text-xs text-zinc-500">{t.laterRaces}</div>
                <ul className="space-y-1.5">
                  {later.map((r) => (
                    <li key={r.roundId}>
                      <Link href={r.href} className="flex items-center gap-2 hover:text-[#ff6b35]">
                        <span className="w-28 shrink-0 text-xs tabular-nums text-zinc-500">{fmtStart(r.startIso, lang)}</span>
                        <span className="min-w-0 flex-1 truncate">
                          {r.leagueName} · {r.track}
                        </span>
                        {r.rsvp.status && (
                          <span className="text-xs">{r.rsvp.status === "ACCEPTED" ? "✅" : r.rsvp.status === "DECLINED" ? "❌" : "❔"}</span>
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : (
          <p className="text-zinc-400">
            {t.noNextRace}{" "}
            <Link href="/leagues" className="text-[#ff6b35] hover:underline">
              {t.findLeague} →
            </Link>
          </p>
        )}
      </section>

      {/* Championships */}
      <section className={card}>
        <h2 className={h2}>{t.champs}</h2>
        {me.championships.length === 0 ? (
          <p className="text-zinc-400">{t.noChamps}</p>
        ) : (
          <ul>
            {me.championships.map((c) => (
              <li key={c.seasonId} className="border-t border-zinc-800 first:border-t-0">
                <Link href={c.href} className="flex items-center gap-3 py-2.5 hover:text-[#ff6b35]">
                  <div className="w-12 shrink-0 text-center">
                    <div className="font-display text-2xl font-bold tabular-nums text-zinc-100">
                      {c.position != null ? c.position : "–"}
                    </div>
                    {c.position != null && c.of > 0 && <div className="text-[10px] text-zinc-500">/ {c.of}</div>}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-zinc-100">{c.leagueName}</div>
                    <div className="truncate text-xs text-zinc-500">
                      {c.seasonName}
                      {c.isTeam && c.teamName ? ` · ${c.teamName}` : ""}
                      {c.classLabel && c.isTeam ? ` · ${c.classLabel}` : ""}
                    </div>
                    <div className="text-xs text-zinc-400">
                      {!c.hasResults
                        ? t.noResultsYet
                        : c.position === 1
                          ? t.leader
                          : c.gapAhead != null
                            ? t.gapAhead(String(c.gapAhead))
                            : ""}
                      {c.classLabel && !c.isTeam && c.classPosition ? ` · ${t.classPos(c.classLabel, c.classPosition)}` : ""}
                    </div>
                  </div>
                  {c.points != null && c.hasResults && (
                    <div className="text-right">
                      <div className="font-semibold tabular-nums text-zinc-100">{c.points}</div>
                      <div className="text-[10px] text-zinc-500">{t.pts}</div>
                    </div>
                  )}
                  <span className="text-zinc-600">›</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Last result */}
      <section className={card}>
        <h2 className={h2}>{t.lastResult}</h2>
        {me.lastResult ? (
          <Link href={me.lastResult.href} className="flex items-center gap-3 hover:text-[#ff6b35]">
            <div className="w-12 shrink-0 text-center font-display text-2xl font-bold tabular-nums text-zinc-100">
              {me.lastResult.status === "CLASSIFIED" ? `P${me.lastResult.position}` : me.lastResult.status}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium text-zinc-100">{me.lastResult.label}</div>
              <div className="text-xs text-zinc-400">
                {new Date(me.lastResult.dateIso).toLocaleDateString(lang === "de" ? "de-DE" : "en-GB", { timeZone: "Europe/Berlin" })}
                {me.lastResult.status === "CLASSIFIED" ? ` · ${me.lastResult.position}/${me.lastResult.fieldSize}` : ""}
                {` · ${me.lastResult.incidents} ${t.incidents}`}
              </div>
            </div>
            <div className="text-right">
              <div className="font-semibold tabular-nums text-zinc-100">{f(me.lastResult.crPoints)}</div>
              <div className="text-[10px] text-zinc-500">{t.crPoints}</div>
            </div>
            <span className="text-zinc-600">›</span>
          </Link>
        ) : (
          <p className="text-zinc-400">{t.noLastResult}</p>
        )}
      </section>

      <div className="flex justify-center gap-4 pb-2 text-xs">
        <Link href={crHref("/cas-rating/ranking", lang)} className="text-[#ff6b35] hover:underline">
          {t.crRanking} →
        </Link>
        <Link href="/more" className="text-[#ff6b35] hover:underline">
          {t.more} →
        </Link>
      </div>
    </div>
  );
}
