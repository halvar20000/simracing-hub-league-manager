import { isResultsOnlyLeague } from "@/lib/special-events";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/date";
import { CountryFlag } from "@/components/CountryFlag";
import { EmptyState, ChartIcon } from "@/components/EmptyState";
import { IRatingChip } from "@/components/IRatingChip";
import { ProAmBadge } from "@/components/ProAmBadge";
import {
  computeDriverStandings,
  computeTeamStandings,
  computeCarStandings,
  computeTeamClassStandings,
  type DriverStanding,
  type TeamStanding,
  type CarStanding,
  type TeamClassGroup,
} from "@/lib/standings";
import { leagueHasTeamCompetition } from "@/lib/team-visibility";
import { isPerRacePenaltySeason } from "@/lib/penalty-application";
import { isStandingsExportEnabled } from "@/lib/standings-export-config";
import {
  isEternalChampionLeague,
  ETERNAL_COUNTED_RACES,
  ETERNAL_LEAGUE_WINDOW,
} from "@/lib/fun-league";
import { isAdminOrSteward } from "@/lib/auth-helpers";
import { RaceByRaceDriverTable } from "@/components/RaceByRaceDriverTable";
import { RaceByRaceTeamTable } from "@/components/RaceByRaceTeamTable";

type StandingsKind = "combined" | "class";
type ViewMode = "list" | "races";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; seasonId: string }>;
}): Promise<Metadata> {
  const { slug, seasonId } = await params;
  const season = await prisma.season.findUnique({
    where: { id: seasonId },
    include: { league: true },
  });
  if (!season || season.league.slug !== slug) {
    return { title: "Standings not found" };
  }
  const eternal = isEternalChampionLeague(slug);
  const title = eternal
    ? `Eternal Champion — ${season.league.name}`
    : `Standings — ${season.league.name} ${season.name} ${season.year}`;
  const description = eternal
    ? `The eternal table of the ${season.league.name} — who is the CAS Eternal Champion?`
    : `Live driver and team standings for ${season.name} ${season.year}.`;
  const image = season.league.logoUrl ?? "/logos/cas-community.webp";
  return {
    title,
    description,
    openGraph: { title, description, type: "website", images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default async function StandingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; seasonId: string }>;
  searchParams: Promise<{ view?: string; cls?: string; car?: string }>;
}) {
  const { slug, seasonId } = await params;
  // Results-only league: no points, no table (special-events.ts).
  if (isResultsOnlyLeague(slug)) redirect(`/leagues/${slug}/seasons/${seasonId}`);
  const { view: viewRaw, cls: clsRaw, car: carRaw } = await searchParams;
  const view: ViewMode = viewRaw === "races" ? "races" : "list";
  type Cls = "combined" | "pro" | "am" | "gdc" | "team" | "car";
  // IEC: collapse all tabs to team view (no driver/per-car views).
  const clsForTeamEvent = (raw: string | undefined): Cls => "team";
  // Leagues without any team competition (e.g. PCCD) hide the Team tab and
  // team standings tables; a direct ?cls=team link falls back to combined.
  const showTeams = leagueHasTeamCompetition(slug);
  const cls: Cls =
    clsRaw === "pro" ? "pro" :
    clsRaw === "am" ? "am" :
    clsRaw === "gdc" ? "gdc" :
    clsRaw === "team" && showTeams ? "team" :
    clsRaw === "car" ? "car" : "combined";
  const viewSuffix = view === "races" ? "&view=races" : "";
  const viewQuery  = view === "races" ? "?view=races" : "";

  const season = await prisma.season.findUnique({
    where: { id: seasonId },
    include: {
      league: true,
      scoringSystem: true,
      carClasses: { orderBy: { displayOrder: "asc" } },
      cars: { orderBy: { displayOrder: "asc" } },
    },
  });
  if (!season || season.league.slug !== slug) notFound();

  // Combined Cup: show one top-level standings tab per car (BMW M2 / Ray
  // F1600 / SpecRacer Ford) instead of the shared single "By Car" tab. The
  // tab list is sourced from the season's Car rows so the tabs appear even
  // before any results are imported. Other leagues keep the single By Car tab.
  const perCarTabs = slug === "cas-combined-cup" && season.cars.length > 0;
  // Which car is selected when cls === "car" (defaults to the first car).
  const selectedCarId =
    perCarTabs && (carRaw && season.cars.some((c) => c.id === carRaw)
      ? carRaw
      : season.cars[0]?.id) || undefined;

  // Publish gate: standings only reflect COMPLETED rounds for the public.
  // Admins/stewards preview the pending round (and its standings impact)
  // before it is published.
  const isAdminViewer = await isAdminOrSteward();
  const previewOpts = { includeUnpublishedRounds: isAdminViewer };

  // A not-yet-published round that already has results — drives the admin
  // preview banner.
  const pendingRound = isAdminViewer
    ? await prisma.round.findFirst({
        where: {
          seasonId,
          status: { not: "COMPLETED" },
          raceResults: { some: {} },
        },
        orderBy: { roundNumber: "desc" },
        select: { roundNumber: true, name: true },
      })
    : null;

  // Latest round with results — used to compute "before this round" snapshot.
  // For the public this is the latest COMPLETED round; admins compare against
  // the latest round with results so the delta reflects the pending round.
  const latestRound = await prisma.round.findFirst({
    where: {
      seasonId,
      raceResults: { some: {} },
      ...(isAdminViewer ? {} : { status: "COMPLETED" }),
    },
    orderBy: { roundNumber: "desc" },
    select: { id: true, roundNumber: true, name: true },
  });

  const [drivers, previousDrivers, teams, cars, teamClasses] = await Promise.all([
    computeDriverStandings(prisma, seasonId, [], previewOpts),
    latestRound
      ? computeDriverStandings(prisma, seasonId, [latestRound.id], previewOpts)
      : Promise.resolve(null as DriverStanding[] | null),
    computeTeamStandings(prisma, seasonId, previewOpts),
  computeCarStandings(prisma, seasonId, {
    ...previewOpts,
    // Combined Cup: participation counts only toward the Combined standing.
    excludeParticipation: slug === "cas-combined-cup",
  }),
  computeTeamClassStandings(prisma, seasonId, previewOpts),
  ]);

  const isTeamEventSeason = teamClasses.length > 0;

  // Team-event seasons (IEC) mirror the round results page exactly: the tab
  // bar is one tab per car class and nothing else — no Combined, no Team, no
  // By Car. `clsRaw` then carries a CarClass shortCode (LMP2 / GT3 / PCUP),
  // not one of the legacy tab keys.
  const teamClassByCode = new Map(
    teamClasses.map((g) => [g.carClassShortCode.toUpperCase(), g])
  );
  const selectedTeamClass = isTeamEventSeason
    ? teamClassByCode.get((clsRaw ?? "").toUpperCase()) ?? teamClasses[0]
    : null;
  // Keep the selected class when switching List / Race by race.
  const teamClsQuery = selectedTeamClass
    ? `cls=${encodeURIComponent(selectedTeamClass.carClassShortCode)}`
    : "";

  const sortByCombined = (a: DriverStanding, b: DriverStanding) =>
    // Drivers who raced at least one round always rank above non-racers.
    Number(b.roundsCompleted > 0) - Number(a.roundsCompleted > 0) ||
    b.combinedTotal - a.combinedTotal ||
    // Tiebreaker: fewer total incidents ranks higher (applies to all leagues).
    a.totalIncidents - b.totalIncidents ||
    b.rawPoints - a.rawPoints ||
    (a.driverLastName ?? "").localeCompare(b.driverLastName ?? "");

  const combined = [...drivers].sort(sortByCombined);
  const previousCombined = previousDrivers
    ? [...previousDrivers].sort(sortByCombined)
    : null;

  const proDrivers = drivers.filter((d) => d.proAmClass === "PRO");
  const previousPro = previousDrivers?.filter((d) => d.proAmClass === "PRO") ?? null;
  const amDrivers = drivers.filter((d) => d.proAmClass === "AM");
  // Raced an introduction race but not classified yet: no points, listed
  // under the Pro and Am tables so they don't just vanish (proam-guest.ts).
  const unclassifiedDrivers = season.proAmEnabled
    ? drivers.filter((d) => !d.proAmClass && d.roundsCompleted > 0)
    : [];
  const previousAm = previousDrivers?.filter((d) => d.proAmClass === "AM") ?? null;

  // GDC — parallel, opt-in class. Filter the already-computed driver
  // standings by the inGdc flag and sort by the GDC total.
  const sortByGdc = (a: DriverStanding, b: DriverStanding) =>
    b.gdcTotal - a.gdcTotal ||
    a.totalIncidents - b.totalIncidents ||
    b.gdcRawPoints - a.gdcRawPoints ||
    (a.driverLastName ?? "").localeCompare(b.driverLastName ?? "");
  const gdcDrivers = season.gdcEnabled
    ? [...drivers].filter((d) => d.inGdc).sort(sortByGdc)
    : [];
  const previousGdc =
    season.gdcEnabled && previousDrivers
      ? [...previousDrivers].filter((d) => d.inGdc).sort(sortByGdc)
      : null;

  const baseHref = `/leagues/${slug}/seasons/${seasonId}/standings`;

  // .xlsx download — same allow-list the API route enforces, so the button is
  // never shown for a league whose export would be rejected. The export always
  // reflects the PUBLISHED standings, even when an admin is previewing.
  const canExport = isStandingsExportEnabled(slug) && drivers.length > 0;

  // CAS Fun League: one-off races, no real championship — the summed table
  // is a tongue-in-cheek "eternal table" whose leader is the Eternal Champion.
  const eternal = isEternalChampionLeague(slug);
  const eternalChampion =
    eternal && combined[0] && combined[0].roundsCompleted > 0 ? combined[0] : null;

  return (
    <div className="space-y-8">
      <div>
        <Link
          href={`/leagues/${slug}/seasons/${seasonId}`}
          className="text-sm text-zinc-400 hover:text-zinc-200"
        >
          ← {season.league.name} {season.name}
        </Link>
        <h1 className="mt-2 font-display text-3xl font-bold">
          {eternal ? (
            <>👑 CAS Eternal Champion</>
          ) : (
            <>
              Standings — {season.name} {season.year}
            </>
          )}
        </h1>
        {eternal && (
          <div className="mt-3 rounded-lg border border-yellow-700/40 bg-gradient-to-br from-yellow-950/40 via-zinc-900 to-zinc-950 p-4">
            {eternalChampion ? (
              <>
                <div className="text-[10px] font-semibold uppercase tracking-widest text-yellow-300/80">
                  Reigning Eternal Champion
                </div>
                <div className="mt-1 font-display text-2xl font-bold text-zinc-100">
                  <CountryFlag code={eternalChampion.countryCode} />
                  {eternalChampion.driverFirstName} {eternalChampion.driverLastName}
                </div>
                <div className="text-xs text-zinc-400 tabular-nums">
                  {eternalChampion.combinedTotal} pts from{" "}
                  {eternalChampion.roundsCompleted}{" "}
                  {eternalChampion.roundsCompleted === 1 ? "race" : "races"}
                </div>
              </>
            ) : (
              <div className="text-sm text-zinc-300">
                The throne is still empty — the first Fun League race crowns
                the first Eternal Champion.
              </div>
            )}
            <p className="mt-3 text-xs text-zinc-400">
              Every Fun League race is a one-off — there is no championship.
              Just for fun, the results add up to an eternal table, and
              whoever leads it carries the title.
            </p>
            <p className="mt-2 text-xs text-zinc-400">
              <span className="font-semibold text-zinc-300">What counts:</span>{" "}
              your last {ETERNAL_COUNTED_RACES} races, taken only from the
              last {ETERNAL_LEAGUE_WINDOW} Fun League races held. Race
              regularly and your newest {ETERNAL_COUNTED_RACES} results always
              count — each new race pushes out your oldest one. Take a break
              and you lose nothing at first; only results older than{" "}
              {ETERNAL_LEAGUE_WINDOW} Fun League races drop out. So newcomers
              can always catch up. Every race with a result counts as taken
              part, DNF and DSQ (0 points) included. Switch to{" "}
              <span className="font-semibold text-zinc-300">Race by race</span>{" "}
              to see which results no longer count.
            </p>
          </div>
        )}
      {pendingRound && (
        <div className="mt-3 rounded border border-orange-500/60 bg-orange-500/10 px-4 py-3 text-sm text-orange-200">
          <span className="font-semibold">Preview — admin only.</span>{" "}
          These standings include R{pendingRound.roundNumber} {pendingRound.name},
          which is not yet public. The public sees standings through the last
          completed round until you mark it Completed.
        </div>
      )}
      {(season.scoringSystem.penaltyPoolMode !== "OFF" || canExport) && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {season.scoringSystem.penaltyPoolMode !== "OFF" && (
            <Link
              href={`/leagues/${slug}/seasons/${seasonId}/penalty-pool`}
              className="inline-block rounded bg-cyan-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-cyan-600"
            >
              View Penalty Pool →
            </Link>
          )}
          {canExport && (
            <a
              href={`/api/export/standings?season=${seasonId}`}
              className="inline-block rounded border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-sm font-medium text-zinc-100 hover:bg-zinc-700"
              title="Download the standings as an Excel workbook (opens in Excel, Numbers or Google Sheets)"
            >
              ⬇ Export standings (.xlsx)
            </a>
          )}
        </div>
      )}

        <p className="mt-1 text-sm text-zinc-400">
          {season.scoringSystem.name}
          {season.proAmEnabled && " • Pro/Am"}
          {season.isMulticlass && " • Multiclass"}
        </p>

        {latestRound && view === "list" && (
          <p className="mt-1 text-xs text-zinc-500">
            Deltas (▲ ▼ +/−) compare to standings before R{latestRound.roundNumber} {latestRound.name}.
          </p>
        )}

        <div className="mt-4 inline-flex rounded border border-zinc-800 bg-zinc-900 p-1 text-xs">
          <Link
            href={teamClsQuery ? `${baseHref}?${teamClsQuery}` : baseHref}
            className={`rounded px-3 py-1.5 ${view === "list" ? "bg-[#ff6b35] text-zinc-950" : "tab-off"}`}
          >
            List view
          </Link>
          <Link
            href={`${baseHref}?view=races${teamClsQuery ? `&${teamClsQuery}` : ""}`}
            className={`rounded px-3 py-1.5 ${view === "races" ? "bg-[#ff6b35] text-zinc-950" : "tab-off"}`}
          >
            Race by race
          </Link>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-zinc-500">
            {isTeamEventSeason ? "Class:" : "Audience:"}
          </span>
          {isTeamEventSeason && (
            <>
              {teamClasses.map((g) => (
                <Link
                  key={g.carClassId}
                  href={`${baseHref}?cls=${encodeURIComponent(g.carClassShortCode)}${viewSuffix}`}
                  className={`rounded px-3 py-1.5 ${selectedTeamClass?.carClassId === g.carClassId ? "bg-[#ff6b35] text-zinc-950" : "tab-off"}`}
                >
                  {g.carClassName}
                </Link>
              ))}
            </>
          )}
          {!isTeamEventSeason && (<>
          <Link href={`${baseHref}${viewQuery}`} className={`rounded px-3 py-1.5 ${cls === "combined" ? "bg-[#ff6b35] text-zinc-950" : "tab-off"}`}>Combined</Link>
          {season.proAmEnabled && (<>
            <Link href={`${baseHref}?cls=pro${viewSuffix}`} className={`rounded px-3 py-1.5 ${cls === "pro" ? "bg-[#ff6b35] text-zinc-950" : "tab-off"}`}>Pro</Link>
            <Link href={`${baseHref}?cls=am${viewSuffix}`} className={`rounded px-3 py-1.5 ${cls === "am" ? "bg-[#ff6b35] text-zinc-950" : "tab-off"}`}>Am</Link>
          </>)}
          {season.gdcEnabled && (
            <Link href={`${baseHref}?cls=gdc${viewSuffix}`} className={`rounded px-3 py-1.5 ${cls === "gdc" ? "bg-[#ff6b35] text-zinc-950" : "tab-off"}`}>GDC</Link>
          )}
          {perCarTabs &&
            season.cars.map((c) => (
              <Link
                key={c.id}
                href={`${baseHref}?cls=car&car=${c.id}`}
                className={`rounded px-3 py-1.5 ${cls === "car" && selectedCarId === c.id ? "bg-[#ff6b35] text-zinc-950" : "tab-off"}`}
              >
                {c.name}
              </Link>
            ))}
          {showTeams && (
            <Link href={`${baseHref}?cls=team${viewSuffix}`} className={`rounded px-3 py-1.5 ${cls === "team" ? "bg-[#ff6b35] text-zinc-950" : "tab-off"}`}>Team</Link>
          )}
          {!perCarTabs && (
            <Link href={`${baseHref}?cls=car${viewSuffix}`} className={`rounded px-3 py-1.5 ${cls === "car" ? "bg-[#ff6b35] text-zinc-950" : "tab-off"}`}>By Car</Link>
          )}
          </>)}
        </div>
      </div>

      {!isTeamEventSeason && cls === "combined" && (
        <section>
        <h2 className="mb-1 text-lg font-semibold">
          {eternal ? "Eternal table" : "Combined Driver Championship"}
        </h2>
        <p className="mb-3 text-xs text-zinc-500">
          {season.scoringSystem.participationInCombined
            ? "Race points + participation − penalties."
            : "Race points − penalties. Participation points are not included in this view."}
          {isPerRacePenaltySeason(slug, seasonId) &&
            " Penalty points are deducted in the race they were incurred. Forgiveness earned in the penalty pool is credited back to the season total when the season completes; no-show points are deducted from the season total at the end of the season."}
        </p>
        {view === "races" ? (
          <RaceByRaceDriverTable
            rows={combined}
            kind="combined"
            participationInCombined={
              season.scoringSystem.participationInCombined ?? true
            }
            dropKeepsParticipation={season.dropWeekKeepsParticipation}
            eternalWindow={eternal}
          />
        ) : (
          <DriversTable
            rows={combined}
            previousRows={previousCombined}
            kind="combined"
            showTeam
            showClass={season.isMulticlass}
            showProAm={season.proAmEnabled}
            showParticipation={
              season.scoringSystem.participationInCombined ?? true
            }
          />
        )}
      </section>
      )}

      {!isTeamEventSeason && cls === "pro" && proDrivers.length > 0 && (
        <section>
          <h2 className="mb-1 text-lg font-semibold">Pro</h2>
          {view === "races" ? (
            <RaceByRaceDriverTable
              rows={proDrivers}
              kind="class"
              participationInCombined={
                season.scoringSystem.participationInCombined ?? true
              }
              dropKeepsParticipation={season.dropWeekKeepsParticipation}
            />
          ) : (
            <DriversTable rows={proDrivers} previousRows={previousPro} kind="class" showTeam />
          )}
        </section>
      )}
      {!isTeamEventSeason && cls === "am" && amDrivers.length > 0 && (
        <section>
          <h2 className="mb-1 text-lg font-semibold">Am</h2>
          {view === "races" ? (
            <RaceByRaceDriverTable
              rows={amDrivers}
              kind="class"
              participationInCombined={
                season.scoringSystem.participationInCombined ?? true
              }
              dropKeepsParticipation={season.dropWeekKeepsParticipation}
            />
          ) : (
            <DriversTable rows={amDrivers} previousRows={previousAm} kind="class" showTeam />
          )}
        </section>
      )}

      {!isTeamEventSeason && (cls === "pro" || cls === "am") && unclassifiedDrivers.length > 0 && (
        <section>
          <h2 className="mb-1 text-lg font-semibold text-zinc-400">Not yet classified</h2>
          <p className="mb-2 text-xs text-zinc-500">
            Introduction race driven, Pro/Am class not set yet. Introduction
            races score no points; the class counts from the next race on.
          </p>
          <ul className="divide-y divide-zinc-800 overflow-hidden rounded border border-zinc-800 text-sm">
            {unclassifiedDrivers.map((d) => (
              <li key={d.registrationId} className="flex items-center gap-3 px-3 py-2">
                <span className="w-10 text-zinc-500 tabular-nums">
                  {d.startNumber ? `#${d.startNumber}` : ""}
                </span>
                <span className="flex-1 text-zinc-300">
                  {[d.driverFirstName, d.driverLastName].filter(Boolean).join(" ")}
                </span>
                <span className="text-xs text-zinc-500">
                  {d.roundsCompleted} introduction race{d.roundsCompleted === 1 ? "" : "s"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!isTeamEventSeason && cls === "gdc" && (
        <section>
          <h2 className="mb-1 text-lg font-semibold">Gentleman Driver Class</h2>
          <p className="mb-3 text-xs text-zinc-500">
            A parallel championship for GDC-flagged drivers, scored off the
            separate GDC points table. Every race counts — drop-weeks do not
            apply here. These points never affect the Combined, Pro or Am
            standings.
          </p>
          <GdcTable rows={gdcDrivers} previousRows={previousGdc} />
        </section>
      )}

      {/* Combined Cup: one tab per car — render only the selected car. */}
      {!isTeamEventSeason && cls === "car" && perCarTabs && (() => {
        const seasonCar = season.cars.find((c) => c.id === selectedCarId);
        const carStanding = cars.find((c) => c.carId === selectedCarId);
        return (
          <section className="space-y-3">
            <div>
              <h2 className="text-lg font-semibold">
                {seasonCar?.name ?? "Car"} Championship
              </h2>
              <p className="mt-1 text-xs text-zinc-500">
                Every race in this car counts — the combined drop-week does not
                apply to the per-car standings.
              </p>
            </div>
            {carStanding && carStanding.drivers.length > 0 ? (
              <div className="overflow-hidden rounded border border-zinc-800">
                <CarDriversTable drivers={carStanding.drivers} />
              </div>
            ) : (
              <p className="rounded border border-zinc-800 bg-zinc-900 p-4 text-sm text-zinc-400">
                No results yet for {seasonCar?.name ?? "this car"}. Results are
                car-tagged automatically when an iRacing JSON file is imported.
              </p>
            )}
          </section>
        );
      })()}

      {/* Other leagues: single "By Car" tab listing every car. */}
      {!isTeamEventSeason && cls === "car" && !perCarTabs && (
        <section className="space-y-4">
          {cars.length === 0 ? (
            <p className="rounded border border-zinc-800 bg-zinc-900 p-4 text-sm text-zinc-400">
              No car-tagged race results yet. Cars are auto-detected when you
              import an iRacing JSON file.
            </p>
          ) : (
            cars.map((car) => (
              <details
                key={car.carId}
                open
                className="rounded border border-zinc-800 bg-zinc-900/50"
              >
                <summary className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 hover:bg-zinc-900">
                  <span className="flex items-center gap-3">
                    {car.carClassShortCode && (
                      <span className="rounded bg-zinc-800 px-2 py-0.5 text-xs text-zinc-300">
                        {car.carClassShortCode}
                      </span>
                    )}
                    <span className="font-display text-base font-semibold">
                      {car.carName}
                    </span>
                    <span className="text-xs text-zinc-500">
                      ({car.drivers.length} driver{car.drivers.length === 1 ? "" : "s"})
                    </span>
                  </span>
                </summary>
                <div className="border-t border-zinc-800">
                  <CarDriversTable drivers={car.drivers} />
                </div>
              </details>
            ))
          )}
        </section>
      )}
      {(cls === "team" || isTeamEventSeason) && teamClasses.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="mb-1 text-lg font-semibold">
                {isTeamEventSeason && selectedTeamClass
                  ? `${selectedTeamClass.carClassName} — Team Championship`
                  : "Team Championship"}
              </h2>
              <p className="text-xs text-zinc-500">
                Endurance / team event — points by class position + bonuses. One championship per car class.
              </p>
            </div>
            <div className="flex items-center gap-1 text-xs">
              <span className="text-zinc-500">View:</span>
              <Link
                href={
                  isTeamEventSeason
                    ? teamClsQuery
                      ? `${baseHref}?${teamClsQuery}`
                      : baseHref
                    : `${baseHref}?cls=team`
                }
                className={`rounded px-2.5 py-1 ${view === "list" ? "bg-[#ff6b35] text-zinc-950" : "tab-off"}`}
              >
                List
              </Link>
              <Link
                href={
                  isTeamEventSeason
                    ? `${baseHref}?view=races${teamClsQuery ? `&${teamClsQuery}` : ""}`
                    : `${baseHref}?view=races&cls=team`
                }
                className={`rounded px-2.5 py-1 ${view === "races" ? "bg-[#ff6b35] text-zinc-950" : "tab-off"}`}
              >
                Race by race
              </Link>
            </div>
          </div>
          {/* Team-event season: one class per tab, so render only the selected
              one. Other seasons reaching this section (?cls=team) still get
              every class stacked. */}
          {(isTeamEventSeason && selectedTeamClass
            ? [selectedTeamClass]
            : teamClasses
          ).map((g) => (
            <details
              key={g.carClassId}
              open
              className="rounded border border-zinc-800 bg-zinc-900/50"
            >
              <summary className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 hover:bg-zinc-900">
                <span className="flex items-center gap-3">
                  <span className="rounded bg-zinc-800 px-2 py-0.5 text-xs text-zinc-300">
                    {g.carClassShortCode}
                  </span>
                  <span className="font-display text-base font-semibold">{g.carClassName}</span>
                  <span className="text-xs text-zinc-500">
                    ({g.teams.length} team{g.teams.length === 1 ? "" : "s"})
                  </span>
                </span>
              </summary>
              <TeamClassTable group={g} view={view} />
            </details>
          ))}
        </section>
      )}
      {cls === "team" && teamClasses.length === 0 && teams.length > 0 && (
        <section>
          <h2 className="mb-1 text-lg font-semibold">Team Championship</h2>
          <p className="mb-3 text-xs text-zinc-500">
            {season.teamScoringMode === "SUM_BEST_N"
              ? `Best ${season.teamScoringBestN ?? 2} drivers per round`
              : "Sum of all team drivers' points"}
            {season.teamScoringWeeksCounted
              ? ` · keep best ${season.teamScoringWeeksCounted} rounds`
              : ""}
            {season.teamScoringRawOnly ? ` · raw points only` : ""}
          </p>
          <TeamsTable rows={teams} />
        </section>
      )}
    </div>
  );
}

function PosCell({ pos, delta }: { pos: number; delta: number | null }) {
  return (
    <>
      <span className="inline-block w-6 text-right tabular-nums">{pos}</span>
      <span className="inline-block w-10 text-left text-[9px] tabular-nums">
        {delta == null || delta === 0 ? null : (
          <span className={delta > 0 ? "text-emerald-400" : "text-red-400"}>
            {delta > 0 ? "▲" : "▼"}{Math.abs(delta)}
          </span>
        )}
      </span>
    </>
  );
}

function ValueCell({
  value,
  delta,
  lowerIsBetter = false,
  width = "w-10",
}: {
  value: number | string;
  delta: number | null;
  lowerIsBetter?: boolean;
  width?: string;
}) {
  const isGood =
    delta == null || delta === 0
      ? false
      : lowerIsBetter
      ? delta < 0
      : delta > 0;
  return (
    <>
      <span className={`inline-block ${width} text-right tabular-nums`}>{value}</span>
      <span className="inline-block w-10 text-left text-[9px] tabular-nums">
        {delta == null || delta === 0 ? null : (
          <span className={isGood ? "text-emerald-400" : "text-red-400"}>
            {delta > 0 ? `+${delta}` : delta}
          </span>
        )}
      </span>
    </>
  );
}
function DriversTable({
  rows,
  previousRows,
  kind,
  showTeam,
  showClass,
  showProAm,
  showParticipation = true,
}: {
  rows: DriverStanding[];
  previousRows: DriverStanding[] | null;
  kind: StandingsKind;
  showTeam?: boolean;
  showClass?: boolean;
  /** Render the Class column as the driver's Pro/Am tier (from proAmClass)
   *  instead of the car class. Takes priority over showClass. */
  showProAm?: boolean;
  /** False hides the Part. column — the Combined view of a season whose
   *  participation points don't count toward combinedTotal (GT3 WCT), where
   *  the column only confused readers. The class views always show it. */
  showParticipation?: boolean;
}) {
  if (rows.length === 0) {
    return <EmptyState icon={<ChartIcon />} title="No standings to show yet" description="Standings will appear after the first round results are imported." />;
  }

  const previousMap = new Map(
    previousRows?.map((d) => [d.registrationId, d]) ?? []
  );
  const previousPositions = new Map(
    previousRows?.map((d, i) => [d.registrationId, i + 1]) ?? []
  );

  return (
    <div className="overflow-hidden rounded border border-zinc-800">
      <table className="w-full text-sm">
        <thead className="bg-zinc-900 text-left text-zinc-400">
          <tr>
            <th className="px-3 py-2">Pos</th>
            <th className="px-3 py-2">#</th>
            <th className="px-3 py-2 driver-col">Driver</th>
            {showTeam && <th className="px-3 py-2">Team</th>}
            {(showClass || showProAm) && <th className="px-3 py-2">Class</th>}
            <th className="px-3 py-2 text-right">Rounds</th>
            <th className="px-3 py-2 text-right">Inc</th>
            <th className="px-3 py-2 text-right">iR</th>
            <th className="px-3 py-2 text-right">Raw</th>
            {showParticipation && <th className="px-3 py-2 text-right">Part.</th>}
            <th className="px-3 py-2 text-right">Pen.</th>
            <th className="px-3 py-2 text-right">Total</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, idx) => {
            const total = kind === "combined" ? r.combinedTotal : r.classTotal;
            const prev = previousMap.get(r.registrationId);
            const prevPos = previousPositions.get(r.registrationId) ?? null;
            const positionDelta = prevPos != null ? prevPos - (idx + 1) : null;
            const incDelta = prev ? r.totalIncidents - prev.totalIncidents : null;
            // Net penalty = gross penalties − season-end forgiveness credit
            // (credit is 0 except on completed per-race-penalty seasons).
            const netPen = r.manualPenalties - r.forgivenessCredit;
            const prevNetPen = prev
              ? prev.manualPenalties - prev.forgivenessCredit
              : null;
            const penDelta = prevNetPen != null ? netPen - prevNetPen : null;
            const rawForView = kind === "combined" ? r.rawPoints : r.classRawPoints;
            const prevRawForView = prev
              ? kind === "combined"
                ? prev.rawPoints
                : prev.classRawPoints
              : null;
            const rawDelta = prevRawForView != null ? rawForView - prevRawForView : null;
            const totalDelta = prev
              ? (kind === "combined" ? r.combinedTotal : r.classTotal) -
                (kind === "combined" ? prev.combinedTotal : prev.classTotal)
              : null;
            return (
              <tr
                key={r.registrationId}
                className="border-t border-zinc-800 hover:bg-zinc-900"
              >
                <td className="px-3 py-2 font-medium tabular-nums"><PosCell pos={idx + 1} delta={positionDelta} /></td>
                <td className="px-3 py-2 text-zinc-500">{r.startNumber ?? "—"}</td>
                <td className={`px-3 py-2 font-medium driver-col ${r.excludedAt || r.retiredAt ? "text-zinc-500 line-through decoration-red-500/60" : ""}`}>
                  <CountryFlag code={r.countryCode} />{r.driverFirstName} {r.driverLastName}
                  {r.excludedAt && (
                    <span className="ml-2 rounded bg-red-950 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-red-300 no-underline">
                      Excluded
                    </span>
                  )}
                  {r.retiredAt && !r.excludedAt && (
                    <span className="ml-2 rounded bg-amber-950 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-amber-300 no-underline">
                      Retired
                    </span>
                  )}
                </td>
                {showTeam && (
                  <td className="px-3 py-2 text-zinc-400">{r.teamName ?? "—"}</td>
                )}
                {(showClass || showProAm) && (
                  <td className="px-3 py-2 text-zinc-400">
                    {showProAm ? <ProAmBadge cls={r.proAmClass} /> : (r.carClassName ?? "—")}
                  </td>
                )}
                <td className="px-3 py-2 text-right text-zinc-400">{r.roundsCompleted}</td>
                <td className="px-3 py-2 text-right text-zinc-400 tabular-nums"><ValueCell value={r.totalIncidents} delta={incDelta} lowerIsBetter /></td>
                <td className="px-3 py-2 text-right">
                  <IRatingChip value={r.iRating} />
                </td>
                <td className="px-3 py-2 text-right text-zinc-400 tabular-nums"><ValueCell value={rawForView} delta={rawDelta} /></td>
                {showParticipation && (
                  <td className="px-3 py-2 text-right text-zinc-400 tabular-nums">
                    {r.participationPoints}
                  </td>
                )}
                <td className="px-3 py-2 text-right text-red-400 tabular-nums"><ValueCell value={netPen > 0 ? `−${netPen}` : 0} delta={penDelta} lowerIsBetter /></td>
                <td className="px-3 py-2 text-right font-bold text-orange-400 tabular-nums"><ValueCell value={total} delta={totalDelta} width="w-12" /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function GdcTable({
  rows,
  previousRows,
}: {
  rows: DriverStanding[];
  previousRows: DriverStanding[] | null;
}) {
  if (rows.length === 0) {
    return (
      <EmptyState
        icon={<ChartIcon />}
        title="No GDC drivers yet"
        description="Flag drivers into the Gentleman Driver Class on the admin roster — they'll appear here with their own ranking once they have results."
      />
    );
  }
  const previousMap = new Map(
    previousRows?.map((d) => [d.registrationId, d]) ?? []
  );
  const previousPositions = new Map(
    previousRows?.map((d, i) => [d.registrationId, i + 1]) ?? []
  );
  return (
    <div className="overflow-hidden rounded border border-zinc-800">
      <table className="w-full text-sm">
        <thead className="bg-zinc-900 text-left text-zinc-400">
          <tr>
            <th className="px-3 py-2">Pos</th>
            <th className="px-3 py-2">#</th>
            <th className="px-3 py-2 driver-col">Driver</th>
            <th className="px-3 py-2">Team</th>
            <th className="px-3 py-2 text-right">Rounds</th>
            <th className="px-3 py-2 text-right">Inc</th>
            <th className="px-3 py-2 text-right">GDC race pts</th>
            <th className="px-3 py-2 text-right">Total</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, idx) => {
            const prev = previousMap.get(r.registrationId);
            const prevPos = previousPositions.get(r.registrationId) ?? null;
            const positionDelta = prevPos != null ? prevPos - (idx + 1) : null;
            const totalDelta = prev ? r.gdcTotal - prev.gdcTotal : null;
            return (
              <tr
                key={r.registrationId}
                className="border-t border-zinc-800 hover:bg-zinc-900"
              >
                <td className="px-3 py-2 font-medium tabular-nums">
                  <PosCell pos={idx + 1} delta={positionDelta} />
                </td>
                <td className="px-3 py-2 text-zinc-500">{r.startNumber ?? "—"}</td>
                <td
                  className={`px-3 py-2 font-medium driver-col ${
                    r.excludedAt || r.retiredAt
                      ? "text-zinc-500 line-through decoration-red-500/60"
                      : ""
                  }`}
                >
                  <CountryFlag code={r.countryCode} />
                  {r.driverFirstName} {r.driverLastName}
                  {r.excludedAt && (
                    <span className="ml-2 rounded bg-red-950 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-red-300 no-underline">
                      Excluded
                    </span>
                  )}
                  {r.retiredAt && !r.excludedAt && (
                    <span className="ml-2 rounded bg-amber-950 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-amber-300 no-underline">
                      Retired
                    </span>
                  )}
                </td>
                <td className="px-3 py-2 text-zinc-400">{r.teamName ?? "—"}</td>
                <td className="px-3 py-2 text-right text-zinc-400">
                  {r.roundsCompleted}
                </td>
                <td className="px-3 py-2 text-right text-zinc-400 tabular-nums">
                  {r.totalIncidents}
                </td>
                <td className="px-3 py-2 text-right text-zinc-400 tabular-nums">
                  {r.gdcRawPoints}
                </td>
                <td className="px-3 py-2 text-right font-bold text-orange-400 tabular-nums">
                  <ValueCell value={r.gdcTotal} delta={totalDelta} width="w-12" />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Per-car driver table (shared by the Combined Cup per-car tabs and the
 *  generic "By Car" tab). Drivers are already sorted by combinedTotal. */
function CarDriversTable({ drivers }: { drivers: CarStanding["drivers"] }) {
  return (
    <table className="w-full text-sm">
      <thead className="text-left text-xs uppercase tracking-wider text-zinc-500">
        <tr>
          <th className="px-3 py-2 w-10">Pos</th>
          <th className="px-3 py-2 driver-col">Driver</th>
          <th className="px-3 py-2">Team</th>
          <th className="px-3 py-2 text-right">Rounds</th>
          <th className="px-3 py-2 text-right">Inc</th>
          <th className="px-3 py-2 text-right">Total</th>
        </tr>
      </thead>
      <tbody>
        {drivers.map((d, i) => (
          <tr key={d.registrationId} className="border-t border-zinc-800">
            <td className="px-3 py-2 font-medium">{i + 1}</td>
            <td className="px-3 py-2 driver-col">
              <span className="inline-flex items-center gap-2">
                <CountryFlag code={d.countryCode} />
                {d.startNumber != null && (
                  <span className="text-xs text-zinc-500">#{d.startNumber}</span>
                )}
                <span>
                  {d.driverFirstName} {d.driverLastName}
                </span>
              </span>
            </td>
            <td className="px-3 py-2 text-zinc-400">{d.teamName ?? "—"}</td>
            <td className="px-3 py-2 text-right tabular-nums">{d.roundsCompleted}</td>
            <td className="px-3 py-2 text-right tabular-nums text-zinc-400">
              {d.totalIncidents}
            </td>
            <td className="px-3 py-2 text-right font-semibold tabular-nums">
              {d.combinedTotal}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function TeamsTable({ rows }: { rows: TeamStanding[] }) {
  return (
    <div className="overflow-hidden rounded border border-zinc-800">
      <table className="w-full text-sm">
        <thead className="bg-zinc-900 text-left text-zinc-400">
          <tr>
            <th className="px-3 py-2">Pos</th>
            <th className="px-3 py-2 driver-col">Team</th>
            <th className="px-3 py-2 text-right">Drivers</th>
            <th className="px-3 py-2 text-right">Race pts</th>
            <th className="px-3 py-2 text-right">Total</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, idx) => (
            <tr key={r.teamId} className="border-t border-zinc-800 hover:bg-zinc-900">
              <td className="px-3 py-2 font-medium">{idx + 1}</td>
              <td className="px-3 py-2 font-medium driver-col">{r.teamName}</td>
              <td className="px-3 py-2 text-right text-zinc-400">{r.driversCount}</td>
              <td className="px-3 py-2 text-right text-zinc-400 tabular-nums">
                {r.scoringPoints}
              </td>
              <td className="px-3 py-2 text-right font-bold text-orange-400 tabular-nums">
                {r.totalPoints}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}


function TeamClassTable({
  group,
  view,
}: {
  group: TeamClassGroup;
  view: "list" | "races";
}) {
  if (view === "list") {
    return (
      <div className="border-t border-zinc-800">
        <table className="w-full text-sm">
          <thead className="text-left text-xs uppercase tracking-wider text-zinc-500">
            <tr>
              <th className="px-3 py-2 w-10">Pos</th>
              <th className="px-3 py-2 driver-col">Team</th>
              <th className="px-3 py-2 text-right">Best</th>
              <th className="px-3 py-2 text-right">Rounds</th>
              <th className="px-3 py-2 text-right">Incidents</th>
              <th
                className="px-3 py-2 text-right"
                title="Penalty points deducted (manual + steward decisions)"
              >
                Pen
              </th>
              <th className="px-3 py-2 text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {group.teams.map((t, i) => (
              <tr key={t.teamId} className="border-t border-zinc-800">
                <td className="px-3 py-2 font-medium">{i + 1}</td>
                <td className="px-3 py-2 font-medium driver-col">{t.teamName}</td>
                <td className="px-3 py-2 text-right text-zinc-300">
                  {t.bestClassFinish != null ? "P" + t.bestClassFinish : "—"}
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{t.roundsCompleted}</td>
                <td className="px-3 py-2 text-right tabular-nums text-zinc-400">{t.totalIncidents}</td>
                <td className="px-3 py-2 text-right tabular-nums text-red-400">
                  {t.totalPenaltyPoints > 0 ? `−${t.totalPenaltyPoints}` : "—"}
                </td>
                <td className="px-3 py-2 text-right font-semibold tabular-nums">{t.totalPoints}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  // Race by race — interactive (search, sort, frozen Team column).
  return <RaceByRaceTeamTable group={group} />;
}
