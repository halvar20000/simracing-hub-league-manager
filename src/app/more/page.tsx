import Link from "next/link";
import type { Metadata } from "next";
import { auth } from "@/auth";
import { getCrLang } from "@/lib/i18n/cas-rating-lang";
import { crHref } from "@/lib/i18n/cas-rating";
import { MY_CAS_DICTS } from "@/lib/i18n/my-cas";
import CrLangSwitch from "@/components/CrLangSwitch";

export const metadata: Metadata = { title: "Mehr" };
export const dynamic = "force-dynamic";

/** The "More" tab of the phone app: everything that is not on a tab. */
export default async function MorePage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string | string[] }>;
}) {
  const { lang: langParam } = await searchParams;
  const [{ lang }, session] = await Promise.all([getCrLang(langParam), auth()]);
  const t = MY_CAS_DICTS[lang];
  const signedIn = !!session?.user?.id;

  const groups: { href: string; label: string; icon: string }[][] = [
    [
      { href: "/leagues", label: t.moreLeagues, icon: "🏆" },
      { href: "/calendar", label: t.moreCalendar, icon: "📅" },
      { href: "/hall-of-fame", label: t.moreHof, icon: "⭐" },
      { href: "/incidents", label: t.moreIncidents, icon: "⚖️" },
    ],
    [
      { href: crHref("/rating", lang), label: t.moreRating, icon: "📈" },
      { href: crHref("/cas-rating/ranking", lang), label: t.moreRanking, icon: "🏁" },
      { href: crHref("/cas-rating", lang), label: t.moreRegulation, icon: "📖" },
    ],
    signedIn
      ? [
          { href: "/registrations", label: t.moreRegistrations, icon: "📝" },
          { href: "/reports", label: t.moreReports, icon: "🚩" },
          { href: "/profile", label: t.moreProfile, icon: "👤" },
          { href: "/profile#notifications", label: t.moreNotifications, icon: "🔔" },
        ]
      : [],
    [
      { href: "/app", label: t.moreApp, icon: "📱" },
      { href: "/stint-planner", label: t.moreStint, icon: "⛽" },
      { href: "/race-logger", label: t.moreLogger, icon: "💾" },
      { href: "/", label: t.moreHomepage, icon: "🏠" },
    ],
  ].filter((g) => g.length > 0);

  return (
    <div className="mx-auto max-w-xl space-y-4 text-sm">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-xl font-bold text-zinc-100">{t.more}</h1>
        <CrLangSwitch lang={lang} />
      </div>
      {groups.map((g, i) => (
        <ul key={i} className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/80">
          {g.map((l) => (
            <li key={l.href} className="border-t border-zinc-800 first:border-t-0">
              <Link href={l.href} className="flex items-center gap-3 px-4 py-3 text-zinc-200 hover:text-[#ff6b35]">
                <span aria-hidden="true" className="w-6 text-center">
                  {l.icon}
                </span>
                <span className="flex-1">{l.label}</span>
                <span className="text-zinc-600">›</span>
              </Link>
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}
