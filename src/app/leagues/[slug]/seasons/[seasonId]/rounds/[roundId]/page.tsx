import { isResultsOnlyLeague } from "@/lib/special-events";
import { standingsLabel } from "@/lib/fun-league";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatMsToTime } from "@/lib/time";
import { CountryFlag } from "@/components/CountryFlag";
import { ProAmBadge } from "@/components/ProAmBadge";
import { CopyLinkButton } from "@/components/CopyLinkButton";
import { protestWindowState, formatCountdown } from "@/lib/protest-window";
import type { Metadata } from "next";
import { auth } from "@/auth";
import { isAdminOrSteward } from "@/lib/auth-helpers";
import { formatDateTime } from "@/lib/date";
import { EmptyState, FlagIcon } from "@/components/EmptyState";
import { RsvpWidget } from "@/components/RsvpWidget";
import { isRsvpClosed } from "@/lib/rsvp-window";
import { readDriverFprTiers, fprPointsForIncidents } from "@/lib/driver-fpr";
import { RaceCenterView } from "@/components/RaceCenterView";
import { DriverOfTheDayHero } from "@/components/DriverOfTheDayHero";
import { leagueHasTeamCompetition } from "@/lib/team-visibility";
import { computeTeamOfTheDay } from "@/lib/team-of-the-day";
import { isPerRacePenaltySeason } from "@/lib/penalty-application";
import { penaltiesScoreToTeam } from "@/lib/team-penalty-attribution";
import { isExpiringVodType, twitchVideoUrl } from "@/lib/twitch";
import { RaceStreamEmbed } from "@/components/RaceStreamEmbed";
import { loadGuestLookup, neutraliseGuestResult } from "@/lib/proam-guest";

/**
 * Twitch's embedded player refuses to load unless the embedding host is named
 * in a `parent` query param, so derive it from the configured site URL.
 */
const TWITCH_PARENT = (() => {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://league.simracing-hub.com";
  try {
    return new URL(raw).hostname;
  } catch {
    return "league.simracing-hub.com";
  }
})();

type Cls = "combined" | "pro" | "am" | "gdc" | "team" | "race1" | "race2" | "quali" | "car" | "teams" | "race-center";

function sortByFinish<R extends { finishStatus: string; finishPosition: number }>(
  rows: R[]
): R[] {
  return [...rows].sort((a, b) => {
    if (a.finishStatus !== b.finishStatus) {
      if (a.finishStatus === "CLASSIFIED") return -1;
      if (b.finishStatus === "CLASSIFIED") return 1;
    }
    return a.finishPosition - b.finishPosition;
  });
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; seasonId: string; roundId: string }>;
}): Promise<Metadata> {
  const { slug, seasonId, roundId } = await params;
  const round = await prisma.round.findUnique({
    where: { id: roundId },
    include: {
      season: { include: { league: true, scoringSystem: true } },
      raceResults: {
        include: { registration: { include: { user: true } } },
      },
    },
  });
  if (
    !round ||
    round.season.league.slug !== slug ||
    round.seasonId !== seasonId
  ) {
    return { title: "Round not found" };
  }

  // Mirror standings.ts: participation only counts toward combined when the
  // scoring-system flag is on (e.g. GT3 WCT has it off).
  const includeParticipationInCombinedMeta =
    round.season.scoringSystem.participationInCombined ?? true;

  // Compute top 3 by aggregated round total (handles multi-race)
  type Agg = {
    name: string;
    total: number;
    classified: boolean;
  };
  const m = new Map<string, Agg>();
  for (const r of round.raceResults) {
    const name = (
      `${r.registration.user.firstName ?? ""} ${r.registration.user.lastName ?? ""}`
    ).trim();
    let a = m.get(r.registrationId);
    if (!a) {
      a = { name, total: 0, classified: false };
      m.set(r.registrationId, a);
    }
    a.total +=
      r.rawPointsAwarded +
      (includeParticipationInCombinedMeta ? r.participationPointsAwarded : 0) -
      r.manualPenaltyPoints +
      (r.correctionPoints ?? 0);
    if (r.finishStatus === "CLASSIFIED") a.classified = true;
  }
  const top3 = [...m.values()]
    .filter((a) => a.classified)
    .sort((a, b) => b.total - a.total)
    .slice(0, 3);

  const title = `${round.season.league.name} R${round.roundNumber} — ${round.track}`;
  // Don't leak the podium via link previews until the round is published
  // (marked COMPLETED). Until then, fall back to a neutral description.
  const isPublished = round.status === "COMPLETED";
  const description =
    isPublished && top3.length === 3
      ? `🥇 ${top3[0].name} · 🥈 ${top3[1].name} · 🥉 ${top3[2].name}`
      : `${round.name} · ${round.season.name} ${round.season.year}`;
  const image = round.season.league.logoUrl ?? "/logos/cas-community.webp";

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "article",
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}

export default async function PublicRoundResults({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; seasonId: string; roundId: string }>;
  searchParams: Promise<{ cls?: string }>;
}) {
  const { slug, seasonId, roundId } = await params;
  const { cls: clsRaw } = await searchParams;

  const session = await auth();
  const sessionUserId = session?.user?.id ?? null;
  // Admins/stewards may preview a round's results before it is published.
  const isAdminViewer = await isAdminOrSteward();

  const round = await prisma.round.findUnique({
    where: { id: roundId },
    include: {
      season: { include: { league: true, scoringSystem: true } },
      raceResults: {
        include: {
          registration: {
            include: { user: true, team: true, carClass: true },
          },
        },
        orderBy: [
          { raceNumber: "asc" },
          { finishStatus: "asc" },
          { finishPosition: "asc" },
        ],
      },
      fprAwards: { include: { team: true, carClass: true } },
      raceCenter: {
        include: {
          charts: { orderBy: { sortOrder: "asc" } },
          comebackUser: { select: { id: true, firstName: true, lastName: true, name: true, countryCode: true } },
        },
      },
      driverOfTheDay: true,
    },
  });
  if (
    !round ||
    round.season.league.slug !== slug ||
    round.seasonId !== seasonId
  ) {
    notFound();
  }

  // RSVP context for the signed-in driver (UPCOMING rounds only).
  let driverRsvpStatus: "ACCEPTED" | "DECLINED" | "TENTATIVE" | null = null;
  let driverIsRegistered = false;
  if (sessionUserId && round.status === "UPCOMING") {
    const reg = await prisma.registration.findUnique({
      where: { seasonId_userId: { seasonId, userId: sessionUserId } },
      select: { id: true, excludedAt: true, retiredAt: true },
    });
    driverIsRegistered = !!reg && !reg.excludedAt && !reg.retiredAt;
    if (reg) {
      const rsvp = await prisma.roundRsvp.findUnique({
        where: {
          roundId_registrationId: { roundId: round.id, registrationId: reg.id },
        },
        select: { status: true },
      });
      driverRsvpStatus = rsvp?.status ?? null;
    }
  }

  const isMulticlass = round.season.isMulticlass;
  const proAmEnabled = round.season.proAmEnabled;
  const gdcEnabled = round.season.gdcEnabled;
  // Mirror standings.ts: when participationInCombined is false (e.g. GT3 WCT),
  // participation points are EXCLUDED from the Combined / Race 1 / Race 2 /
  // By Car totals. Pro/Am tabs still include participation because the
  // standings engine's classTotal is not gated by this flag.
  const includeParticipationInCombined =
    round.season.scoringSystem.participationInCombined ?? true;
  const rawTeamResults = await prisma.teamResult.findMany({
    where: { roundId: round.id },
    include: {
      team: { select: { id: true, name: true } },
      carClass: { select: { id: true, name: true, shortCode: true, displayOrder: true } },
      participations: {
        include: {
          registration: {
            include: {
              user: { select: { firstName: true, lastName: true, countryCode: true } },
            },
          },
        },
      },
    },
    orderBy: [{ classPosition: "asc" }, { finishPosition: "asc" }],
  });

  // ---- Steward penalties on the TEAM entry (IEC) -------------------------
  // Same attribution as computeTeamClassStandings in src/lib/standings.ts:
  // a driver's POINTS_DEDUCTION counts against the entry he was racing, so
  // this page and the championship table can never disagree.
  const teamStewardPenaltyById = new Map<string, number>();
  if (penaltiesScoreToTeam(slug)) {
    const teamPens = await prisma.penalty.findMany({
      where: {
        roundId,
        type: "POINTS_DEDUCTION",
        pointsValue: { gt: 0 },
        source: { not: "NO_RSVP_NO_SHOW" },
      },
      select: {
        registrationId: true,
        teamId: true,
        pointsValue: true,
        forgivenPoints: true,
        autoForgivenPoints: true,
        registration: { select: { teamId: true, carClassId: true } },
      },
    });
    for (const p of teamPens) {
      // The team the steward issued it to wins, then the car the driver
      // actually took a stint in, then the team on the registration — same
      // rule as standings.ts.
      const drove = p.teamId
        ? rawTeamResults.find((tr) => tr.teamId === p.teamId)
        : rawTeamResults.find((tr) =>
            tr.participations.some((d) => d.registrationId === p.registrationId)
          );
      const teamId = p.teamId ?? drove?.teamId ?? p.registration.teamId;
      if (!teamId) continue;
      const effective = Math.max(
        0,
        (p.pointsValue ?? 0) -
          (p.forgivenPoints ?? 0) -
          (p.autoForgivenPoints ?? 0)
      );
      if (effective <= 0) continue;
      const entries = rawTeamResults.filter((tr) => tr.teamId === teamId);
      const target =
        drove ??
        entries.find((tr) => tr.carClassId === p.registration.carClassId) ??
        (entries.length === 1 ? entries[0] : undefined);
      if (!target) continue;
      teamStewardPenaltyById.set(
        target.id,
        (teamStewardPenaltyById.get(target.id) ?? 0) + effective
      );
    }
  }
  const teamResultsForRound = rawTeamResults.map((tr) => ({
    ...tr,
    stewardPenaltyPoints: teamStewardPenaltyById.get(tr.id) ?? 0,
  }));
  const hasTeamData = teamResultsForRound.length > 0;

  // Team of the Day — computed live from the result rows rather than stored, so
  // it can never contradict a corrected result (see src/lib/team-of-the-day.ts).
  const teamOfTheDay = hasTeamData
    ? computeTeamOfTheDay(
        teamResultsForRound.map((tr) => ({
          teamId: tr.teamId,
          teamName: tr.team.name,
          carClassId: tr.carClass?.id ?? null,
          carClassName: tr.carClass?.name ?? "",
          carClassShortCode: tr.carClass?.shortCode ?? "",
          startPosition: tr.startPosition,
          classPosition: tr.classPosition,
          lapsCompleted: tr.lapsCompleted,
          totalIncidents: tr.totalIncidents,
          finishStatus: String(tr.finishStatus),
        }))
      )
    : null;
  // Publish gate: results + standings impact only go public once the round is
  // marked COMPLETED. Admins/stewards see a preview before that; the public
  // sees a "being reviewed" note instead of the tables.
  const resultsPublished = round.status === "COMPLETED";
  const showResults = resultsPublished || isAdminViewer;
  const hasAnyResults = round.raceResults.length > 0 || hasTeamData;
  const racesPerRound = round.season.scoringSystem.racesPerRound ?? 1;
  const isMultiRace = racesPerRound > 1;

  // Lookup tables for the team-event team tables.
  //   - raceResultByRegId: a registration's race-1 result for this round
  //     (provides qualifyingTimeMs per driver and the driver's identity).
  //   - fprByTeamAndClass: FPR-award points per (teamId, carClassId) for
  //     the "Bonus Pts" column.
  const raceResultByRegId = new Map<
    string,
    {
      qualifyingTimeMs: number | null;
      bestLapTimeMs: number | null;
      firstName: string | null;
      lastName: string | null;
      countryCode: string | null;
    }
  >();
  for (const rr of round.raceResults) {
    if (rr.raceNumber !== 1 && raceResultByRegId.has(rr.registrationId)) continue;
    raceResultByRegId.set(rr.registrationId, {
      qualifyingTimeMs: rr.qualifyingTimeMs,
      bestLapTimeMs: rr.bestLapTimeMs,
      firstName: rr.registration.user.firstName,
      lastName: rr.registration.user.lastName,
      countryCode: rr.registration.user.countryCode,
    });
  }
  const fprByTeamAndClass = new Map<string, number>();
  for (const a of round.fprAwards) {
    fprByTeamAndClass.set(
      `${a.teamId}::${a.carClassId ?? ""}`,
      a.fprPointsAwarded
    );
  }
  // Reuse the same fallback the standings engine uses: when TeamResult
  // rawPointsAwarded is 0 (typical for IEC imports), derive race points
  // from scoringSystem.pointsTable[classPosition].
  const seasonPointsTable = (round.season.scoringSystem.pointsTable ?? {}) as Record<string, number>;
  // Scoring flags used by both team tables to derive participation + FPR
  // the same way computeTeamClassStandings does in src/lib/standings.ts.
  const teamScoringFlags = {
    participationPoints: round.season.scoringSystem.participationPoints ?? 0,
    participationMinDistancePct:
      round.season.scoringSystem.participationMinDistancePct ?? 75,
    racePointsMinDistancePct:
      round.season.scoringSystem.racePointsMinDistancePct ?? 50,
    driverFprEnabled: !!round.season.scoringSystem.driverFprEnabled,
    driverFprTiers: round.season.scoringSystem.driverFprEnabled
      ? readDriverFprTiers(round.season.scoringSystem.driverFprTiers)
      : [],
    driverFprMinDistancePct:
      round.season.scoringSystem.driverFprMinDistancePct ?? 90,
  };

  // For team-event rounds (e.g. IEC), build the list of car classes present
  // in this round's team results, sorted by displayOrder. Each becomes its
  // own tab on the page; the cls URL param holds the carClass shortCode.
  type RoundTeamClass = {
    id: string;
    name: string;
    shortCode: string;
    displayOrder: number;
  };
  const roundTeamClassesById = new Map<string, RoundTeamClass>();
  for (const tr of teamResultsForRound) {
    if (tr.carClass && !roundTeamClassesById.has(tr.carClass.id)) {
      roundTeamClassesById.set(tr.carClass.id, tr.carClass);
    }
  }
  const roundTeamClasses = [...roundTeamClassesById.values()].sort(
    (a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name)
  );
  const teamClassByCode = new Map(
    roundTeamClasses.map((c) => [c.shortCode.toUpperCase(), c])
  );
  const defaultTeamClass: RoundTeamClass | null = roundTeamClasses[0] ?? null;
  const selectedTeamClass: RoundTeamClass | null = hasTeamData
    ? teamClassByCode.get((clsRaw ?? "").toUpperCase()) ??
      defaultTeamClass
    : null;

  // Leagues without any team competition (e.g. PCCD) hide every team tab,
  // table and column on this page.
  const showTeams = leagueHasTeamCompetition(slug);

  // Team-event rounds (e.g. IEC) collapse to the class/team grouping only —
  // mirrors the standings page behaviour. All driver-centric tabs are hidden.
  const defaultCls: Cls = hasTeamData ? "teams" : "combined";
  const clsResolved: Cls =
    // In team mode, the clsRaw is a carClass shortCode (e.g. "GTP"), not one
    // of the legacy tab keys. Treat it as the team-mode marker.
    hasTeamData && selectedTeamClass
      ? "teams"
      : clsRaw === "pro"
        ? "pro"
        : clsRaw === "am"
          ? "am"
          : clsRaw === "gdc"
          ? "gdc"
          : clsRaw === "team"
            ? "team"
            : clsRaw === "race1"
              ? "race1"
              : clsRaw === "race2"
                ? "race2"
                : clsRaw === "quali"
                  ? "quali"
                  : clsRaw === "car"
                    ? "car"
                    : clsRaw === "teams"
                      ? "teams"
                      : clsRaw === "race-center"
                        ? "race-center"
                        : defaultCls;
  // No team competition → a direct ?cls=team link falls back to combined.
  const cls: Cls = !showTeams && clsResolved === "team" ? "combined" : clsResolved;

  const baseHref = `/leagues/${slug}/seasons/${seasonId}/rounds/${roundId}`;
  const allRows = round.raceResults;
  // Pro/Am intro races (proam-guest.ts): the driver keeps his overall position
  // but scores nothing and has no class in this round. Neutralised here, so
  // every table and total below follows on its own.
  let introRaceCount = 0;
  if (proAmEnabled) {
    const guests = await loadGuestLookup(prisma, round.seasonId, true);
    for (const r of allRows) {
      if (guests.isGuest(r.registrationId, r.registration.proAmClass, round.id)) {
        neutraliseGuestResult(r);
        r.registration = { ...r.registration, proAmClass: null };
        introRaceCount++;
      }
    }
  }

  // ---- Pro/Am class-relative race points -------------------------------
  // For Pro/Am seasons (GT3 WCT), championship race points come from the
  // driver's position WITHIN their Pro/Am class, NOT their overall
  // finishing position. The stored RaceResult.rawPointsAwarded reflects
  // the overall position, so the round result tables would otherwise
  // disagree with the standings page (which recomputes class-relative
  // points). Replicate the standings logic here so the numbers match.
  //
  //   classRacePointsByResult: resultId -> race points (before
  //   participation / penalty). null when the season isn't Pro/Am — in
  //   that case rawPointsAwarded is already correct.
  let classRacePointsByResult: Map<string, number> | null = null;
  if (proAmEnabled) {
    classRacePointsByResult = new Map<string, number>();
    const minPct =
      round.season.scoringSystem.racePointsMinDistancePct ?? 50;
    // Same eligibility filter + ranking as src/lib/standings.ts: only
    // non-DSQ/DNS results above the distance threshold are ranked,
    // sorted by overall finish position, then numbered per class.
    const classified = [...allRows]
      .filter(
        (r) =>
          r.finishStatus !== "DSQ" &&
          r.finishStatus !== "DNS" &&
          r.raceDistancePct >= minPct
      )
      .sort((a, b) => a.finishPosition - b.finishPosition);
    let proRank = 0;
    let amRank = 0;
    for (const r of classified) {
      const cls = r.registration.proAmClass;
      let rank: number | null = null;
      if (cls === "PRO") rank = ++proRank;
      else if (cls === "AM") rank = ++amRank;
      if (rank != null) {
        classRacePointsByResult.set(
          r.id,
          seasonPointsTable[String(rank)] ?? 0
        );
      }
    }
  }
  // Race points for a single result — class-relative when Pro/Am,
  // otherwise the stored overall-position value. Fallback to
  // rawPointsAwarded when a result has no class rank (matches the
  // standings engine: e.g. a classified driver with no Pro/Am class
  // assigned still scores their overall-position points).
  const racePointsOf = (r: { id: string; rawPointsAwarded: number }): number =>
    classRacePointsByResult
      ? classRacePointsByResult.get(r.id) ?? r.rawPointsAwarded
      : r.rawPointsAwarded;

  // For multi-race rounds, the per-race row sets
  const race1Rows = sortByFinish(allRows.filter((r) => r.raceNumber === 1));
  const race2Rows = sortByFinish(allRows.filter((r) => r.raceNumber === 2));

  // Aggregate per driver for the Combined / Team views (works for both
  // single-race and multi-race rounds).
  //
  // Two parallel race-point totals per driver:
  //   racePoints / totalPoints       — class-relative for Pro/Am (matches
  //                                    the driver championship)
  //   combinedRacePoints /
  //   combinedTotalPoints            — overall-position points (raw
  //                                    rawPointsAwarded). Team scoring uses
  //                                    these so the team championship is
  //                                    driven by combined results, not
  //                                    by Pro/Am rank.
  type Agg = {
    registrationId: string;
    rows: typeof allRows;
    raceResultsByNumber: Map<number, (typeof allRows)[number]>;
    racePoints: number;                  // class-relative for Pro/Am, else overall
    combinedRacePoints: number;          // always overall (rawPointsAwarded)
    participationPoints: number;
    penaltyPoints: number;
    totalPoints: number;                 // total using class-relative race pts
    combinedTotalPoints: number;         // total using combined race pts
    teamRoundPoints: number;             // contribution to the TEAM standings
    incidents: number;
    fprPoints: number;                   // driver FPR for the round (0 if off)
  };
  const aggMap = new Map<string, Agg>();
  for (const r of allRows) {
    let a = aggMap.get(r.registrationId);
    if (!a) {
      a = {
        registrationId: r.registrationId,
        rows: [],
        raceResultsByNumber: new Map(),
        racePoints: 0,
        combinedRacePoints: 0,
        participationPoints: 0,
        penaltyPoints: 0,
        totalPoints: 0,
        combinedTotalPoints: 0,
        teamRoundPoints: 0,
        incidents: 0,
        fprPoints: 0,
      };
      aggMap.set(r.registrationId, a);
    }
    a.rows.push(r);
    a.raceResultsByNumber.set(r.raceNumber, r);
    a.racePoints += racePointsOf(r);
    a.combinedRacePoints += r.rawPointsAwarded;
    a.participationPoints += r.participationPointsAwarded;
    a.penaltyPoints += r.manualPenaltyPoints;
    a.incidents += r.incidents;
  }
  // Steward / admin penalties belong in this round's Pen column whenever they
  // are applied straight away, i.e.:
  //   * per-race penalty mode (GT3 WCT 13th Season onward), and
  //   * every season WITHOUT a deferred pool — PCCD, IEC, Nascar, SFL,
  //     Combined Cup. Those already lose the points in the championship the
  //     moment the verdict is saved, so showing gross points here made the
  //     round page disagree with the standings.
  // Deferred-pool seasons (GT3 WCT) stay out: their points only count once an
  // admin releases the pool at season end. No-show penalties stay out too —
  // that driver has no result in this round anyway.
  // On a team-penalty league (IEC) the driver tables never show these points:
  // they are deducted from the team entry above, exactly as the championship
  // does, so showing them here as well would double-count them on screen.
  const appliesPenaltiesImmediately =
    !penaltiesScoreToTeam(slug) &&
    (isPerRacePenaltySeason(slug, seasonId) ||
      !round.season.scoringSystem.deferPenaltyPoints);
  if (appliesPenaltiesImmediately) {
    const roundIncidentPenalties = await prisma.penalty.findMany({
      where: {
        roundId,
        type: "POINTS_DEDUCTION",
        pointsValue: { gt: 0 },
        source: { not: "NO_RSVP_NO_SHOW" },
      },
      select: {
        registrationId: true,
        pointsValue: true,
        forgivenPoints: true,
        autoForgivenPoints: true,
      },
    });
    for (const p of roundIncidentPenalties) {
      const a = aggMap.get(p.registrationId);
      if (!a) continue;
      // Mirror computeDriverStandings: forgiven points (manual + automatic)
      // are never deducted twice.
      a.penaltyPoints += Math.max(
        0,
        (p.pointsValue ?? 0) -
          (p.forgivenPoints ?? 0) -
          (p.autoForgivenPoints ?? 0)
      );
    }
  }
  for (const a of aggMap.values()) {
    // Driver FPR for the round — mirrors computeDriverStandings: based on the
    // driver's total incidents across the round, awarded only when every race
    // met the min-distance threshold. Folded into the Bonus column + Total so
    // the round page matches the season standings.
    const fprEligible =
      a.rows.length > 0 &&
      a.rows.every(
        (r) =>
          (r.raceDistancePct ?? 0) >= teamScoringFlags.driverFprMinDistancePct
      );
    a.fprPoints =
      teamScoringFlags.driverFprEnabled && fprEligible
        ? fprPointsForIncidents(a.incidents, teamScoringFlags.driverFprTiers)
        : 0;
    a.totalPoints =
      a.racePoints +
      (includeParticipationInCombined ? a.participationPoints : 0) +
      a.fprPoints -
      a.penaltyPoints;
    // combinedTotalPoints feeds the Team view, whose championship is raw-based —
    // keep FPR out of it (FPR only affects the driver Combined total above).
    a.combinedTotalPoints =
      a.combinedRacePoints +
      (includeParticipationInCombined ? a.participationPoints : 0) -
      a.penaltyPoints;
  }
  const aggRows = [...aggMap.values()].sort(
    (a, b) =>
      b.totalPoints - a.totalPoints ||
      // Tiebreaker — mirrors the season standings rule (src/lib/standings.ts):
      // on equal points, fewer incidents ranks higher, then more race points
      // (before bonus), then more races completed, then last name for stability.
      a.incidents - b.incidents ||
      b.combinedRacePoints - a.combinedRacePoints ||
      b.rows.length - a.rows.length ||
      (a.rows[0]?.registration.user.lastName ?? "").localeCompare(
        b.rows[0]?.registration.user.lastName ?? ""
      )
  );

  // Pro / Am views still operate on per-race-result rows.
  // Filter on the driver's Pro/Am tier (Registration.proAmClass) — NOT on
  // carClass.shortCode. The clean Pro/Am model (proAmEnabled, isMulticlass
  // false) has no car class on the registration, so the old carClass filter
  // left both tabs empty. proAmClass is populated for the legacy season too
  // (it duplicates the fake "Pro"/"Am" car classes), so this works for both.
  const proRows = sortByFinish(
    allRows.filter((r) => r.registration.proAmClass === "PRO")
  );
  const amRows = sortByFinish(
    allRows.filter((r) => r.registration.proAmClass === "AM")
  );

  // ---- GDC (Gentleman Driver Class) class-relative race points ----------
  // Independent of Pro/Am: any driver with Registration.inGdc scores points
  // from their rank WITHIN the GDC cohort (ScoringSystem.gdcPointsTable),
  // mirroring computeGdcStandings in src/lib/standings.ts so the round table
  // agrees with the GDC standings. Same eligibility filter + finishing order.
  const gdcPointsTable = (round.season.scoringSystem.gdcPointsTable ?? {}) as Record<
    string,
    number
  >;
  let gdcRacePointsByResult: Map<string, number> | null = null;
  if (gdcEnabled) {
    gdcRacePointsByResult = new Map<string, number>();
    const minPct = round.season.scoringSystem.racePointsMinDistancePct ?? 50;
    const classified = [...allRows]
      .filter(
        (r) =>
          r.finishStatus !== "DSQ" &&
          r.finishStatus !== "DNS" &&
          r.raceDistancePct >= minPct
      )
      .sort((a, b) => a.finishPosition - b.finishPosition);
    let gdcRank = 0;
    for (const r of classified) {
      if (r.registration.inGdc) {
        gdcRank++;
        gdcRacePointsByResult.set(r.id, gdcPointsTable[String(gdcRank)] ?? 0);
      }
    }
  }
  const gdcRows = sortByFinish(
    allRows.filter((r) => r.registration.inGdc)
  );

  // ---- Team groupings ----------------------------------------------------
  // Mirrors computeTeamStandings() in src/lib/standings.ts so this round view
  // and the season Team championship can never disagree:
  //   * a driver with NO team is not a team. Team-less ("Independent")
  //     drivers used to be bucketed into a fake team here, which could even
  //     top the table — they are now left out of the Team view entirely.
  //   * best-N and the points basis come from the Season, never a constant.
  const teamBestN =
    round.season.teamScoringMode === "SUM_BEST_N"
      ? round.season.teamScoringBestN ?? 2
      : Number.POSITIVE_INFINITY;
  // iRLM "Source: Raw Results / Bonus: None" — participation never counts.
  const teamRawOnly = !!round.season.teamScoringRawOnly;
  // Combined Cup rulebook §5.2: the best N drivers per ROUND, ranked on the
  // combined (Race 1 + Race 2) race points. Every other league picks the best
  // N per RACE and sums the races.
  const teamPerRoundCombined = slug === "cas-combined-cup";
  /** One race result's contribution to its team, per the season's rules. */
  const teamPointsOfRow = (r: (typeof allRows)[number]) =>
    teamPerRoundCombined
      ? r.rawPointsAwarded - r.manualPenaltyPoints
      : teamRawOnly
        ? r.rawPointsAwarded
        : r.rawPointsAwarded +
          r.participationPointsAwarded -
          r.manualPenaltyPoints;
  for (const a of aggMap.values()) {
    a.teamRoundPoints = a.rows.reduce((s, r) => s + teamPointsOfRow(r), 0);
  }

  type TeamRow = {
    teamName: string;
    drivers: Agg[];
    topNTotal: number;
    bestFinish: number | null;
    /** Registration ids that actually contributed to topNTotal. */
    countingIds: Set<string>;
  };
  const byTeam = new Map<string, Agg[]>();
  for (const a of aggRows) {
    // Use the lowest-raceNumber row for team / class info
    const sample = a.rows[0];
    const key = sample.registration.team?.name;
    if (!key) continue; // no team → no team scoring, by definition
    const arr = byTeam.get(key);
    if (arr) arr.push(a);
    else byTeam.set(key, [a]);
  }
  const teamRows: TeamRow[] = [...byTeam.entries()]
    .map(([teamName, drivers]) => {
      const byPts = [...drivers].sort(
        (a, b) => b.teamRoundPoints - a.teamRoundPoints
      );
      const countingIds = new Set<string>();
      let topNTotal = 0;
      if (teamPerRoundCombined) {
        // Best N drivers of the whole round.
        const topN = Number.isFinite(teamBestN)
          ? byPts.slice(0, teamBestN)
          : byPts;
        topNTotal = topN.reduce((s, d) => s + d.teamRoundPoints, 0);
        for (const d of topN) countingIds.add(d.registrationId);
      } else {
        // Best N drivers within EACH race, summed across the round's races.
        const byRace = new Map<number, { id: string; pts: number }[]>();
        for (const d of drivers) {
          for (const r of d.rows) {
            const list = byRace.get(r.raceNumber) ?? [];
            list.push({ id: d.registrationId, pts: teamPointsOfRow(r) });
            byRace.set(r.raceNumber, list);
          }
        }
        for (const list of byRace.values()) {
          const sorted = [...list].sort((a, b) => b.pts - a.pts);
          const taken = Number.isFinite(teamBestN)
            ? sorted.slice(0, teamBestN)
            : sorted;
          for (const e of taken) {
            topNTotal += e.pts;
            countingIds.add(e.id);
          }
        }
      }
      const classifieds = drivers.flatMap((d) =>
        d.rows.filter((r) => r.finishStatus === "CLASSIFIED")
      );
      const bestFinish =
        classifieds.length > 0
          ? Math.min(...classifieds.map((r) => r.finishPosition))
          : null;
      return { teamName, drivers: byPts, topNTotal, bestFinish, countingIds };
    })
    .sort((a, b) => b.topNTotal - a.topNTotal);

  // Combined-view "winner" (overall leader) for gap calc — only meaningful
  // for single-race rounds today
  const combinedWinner = !isMultiRace
    ? allRows.find(
        (r) => r.finishStatus === "CLASSIFIED" && r.finishPosition === 1
      )
    : null;

  const pillBase = "rounded px-3 py-1.5 transition-colors";
  const pillOn = "bg-[#ff6b35] text-zinc-950";
  const pillOff = "tab-off";

  return (
    <div className="space-y-6">
      <div className="flex items-baseline justify-between">
        <div>
          <h1 className="text-2xl font-bold">
            R{round.roundNumber} — {round.name}
          </h1>
          <p className="text-sm text-zinc-400">
            {round.track}
            {round.trackConfig ? ` (${round.trackConfig})` : ""}
            {" • "}
            {formatDateTime(round.startsAt)}
            {isMulticlass && " • Multiclass"}
            {isMultiRace && ` • ${racesPerRound} races per round`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <CopyLinkButton />
          <Link
            href={`/leagues/${slug}/seasons/${seasonId}/rounds/${roundId}/grid`}
            className="rounded border border-zinc-700 px-3 py-1.5 text-sm text-zinc-300 hover:bg-zinc-800"
          >
            🏁 Grid &amp; Waiting List
          </Link>
          {round.season.scoringSystem.incidentReportingEnabled && (
            <ReportButton
              href={`/leagues/${slug}/seasons/${seasonId}/rounds/${roundId}/report`}
              isSteward={isAdminViewer}
              window={protestWindowState({
                raceStartsAt: round.startsAt,
                protestCooldownHours: round.season.scoringSystem.protestCooldownHours,
                protestWindowHours: round.season.scoringSystem.protestWindowHours,
              })}
            />
          )}
          <Link
            href={`/leagues/${slug}/seasons/${seasonId}`}
            className="text-sm text-zinc-400 hover:text-zinc-100"
          >
            ← Season
          </Link>
        </div>
      </div>

      {(round.youtubeVideoId || round.twitchVideoId) && (
        <section>
          <h2 className="mb-2 text-sm font-semibold text-zinc-300">
            📺 Race stream
          </h2>
          <RaceStreamEmbed
            youtubeVideoId={round.youtubeVideoId}
            twitchVideoId={round.twitchVideoId}
            twitchParent={TWITCH_PARENT}
          />
          {!round.youtubeVideoId &&
            round.twitchVideoId &&
            isExpiringVodType(round.twitchVideoType) && (
              <p className="mt-2 text-xs text-amber-300/80">
                ⚠ Twitch deletes past broadcasts after a few weeks — if the
                player stays blank, this replay is no longer available.{" "}
                <a
                  href={twitchVideoUrl(round.twitchVideoId)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-amber-200"
                >
                  Open on Twitch
                </a>
              </p>
            )}
        </section>
      )}

      {round.driverOfTheDay && showResults && (
        <DriverOfTheDayHero dotd={round.driverOfTheDay} />
      )}

      {isAdminViewer && !resultsPublished && hasAnyResults && (
        <div className="rounded border border-orange-500/60 bg-orange-500/10 px-4 py-3 text-sm text-orange-200">
          <span className="font-semibold">Preview — admin only.</span>{" "}
          These results and their standings impact are not yet public. They go
          live when you set this round to <span className="font-semibold">Completed</span>{" "}
          on the{" "}
          <Link
            href={`/admin/leagues/${slug}/seasons/${seasonId}/rounds/${roundId}/edit`}
            className="underline hover:text-orange-100"
          >
            edit round
          </Link>{" "}
          page.
        </div>
      )}

      {sessionUserId && round.status === "UPCOMING" && (
        <RsvpWidget
          roundId={round.id}
          roundStatus={round.status}
          currentStatus={driverRsvpStatus}
          isRegistered={driverIsRegistered}
          rsvpMode={round.season.league.rsvpMode}
          leagueName={round.season.league.name}
          noShowRule={{
            penaltyPoolMode: round.season.scoringSystem.penaltyPoolMode,
            noRsvpNoShowPenaltyPoints:
              round.season.scoringSystem.noRsvpNoShowPenaltyPoints,
          }}
          isClosed={isRsvpClosed({
            startsAt: round.startsAt,
            status: round.status,
            rsvpCloseBeforeHours: round.season.league.rsvpCloseBeforeHours,
          })}
        />
      )}

      {!showResults && (
        <div className="rounded border border-zinc-800 bg-zinc-900 px-4 py-6 text-center">
          {hasAnyResults ? (
            <>
              <p className="text-sm font-medium text-zinc-200">
                Results are being reviewed
              </p>
              <p className="mt-1 text-sm text-zinc-400">
                The race results and updated standings will be published once
                the stewards have checked them.
              </p>
            </>
          ) : (
            <>
              <p className="text-sm font-medium text-zinc-200">
                No results yet
              </p>
              <p className="mt-1 text-sm text-zinc-400">
                Results will appear here once the race has run and the round is
                completed.
              </p>
            </>
          )}
        </div>
      )}

      {showResults && (
      <>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-zinc-500">View:</span>
        {hasTeamData ? (
          // Team-event rounds (IEC): one tab per car class. Each tab shows
          // team race results above and team qualifying below.
          roundTeamClasses.map((c) => {
            const active = selectedTeamClass?.id === c.id;
            return (
              <Link
                key={c.id}
                href={`${baseHref}?cls=${encodeURIComponent(c.shortCode)}`}
                className={`${pillBase} ${active ? pillOn : pillOff}`}
              >
                {c.name}
              </Link>
            );
          })
        ) : (
          <>
            <Link
              href={baseHref}
              className={`${pillBase} ${cls === "combined" ? pillOn : pillOff}`}
            >
              Combined
            </Link>
            <Link
              href={`${baseHref}?cls=quali`}
              className={`${pillBase} ${cls === "quali" ? pillOn : pillOff}`}
            >
              Quali
            </Link>
            {isMultiRace && (
              <>
                <Link
                  href={`${baseHref}?cls=race1`}
                  className={`${pillBase} ${cls === "race1" ? pillOn : pillOff}`}
                >
                  Race 1
                </Link>
                <Link
                  href={`${baseHref}?cls=race2`}
                  className={`${pillBase} ${cls === "race2" ? pillOn : pillOff}`}
                >
                  Race 2
                </Link>
              </>
            )}
            {proAmEnabled && (
              <>
                <Link
                  href={`${baseHref}?cls=pro`}
                  className={`${pillBase} ${cls === "pro" ? pillOn : pillOff}`}
                >
                  Pro
                </Link>
                <Link
                  href={`${baseHref}?cls=am`}
                  className={`${pillBase} ${cls === "am" ? pillOn : pillOff}`}
                >
                  Am
                </Link>
              </>
            )}
            {gdcEnabled && (
              <Link
                href={`${baseHref}?cls=gdc`}
                className={`${pillBase} ${cls === "gdc" ? pillOn : pillOff}`}
              >
                GDC
              </Link>
            )}
            {showTeams && (
              <Link
                href={`${baseHref}?cls=team`}
                className={`${pillBase} ${cls === "team" ? pillOn : pillOff}`}
              >
                Team
              </Link>
            )}
            <Link
              href={`${baseHref}?cls=car`}
              className={`${pillBase} ${cls === "car" ? pillOn : pillOff}`}
            >
              By Car
            </Link>
          </>
        )}
        {round.raceCenter?.publishedAt && (
          <Link
            href={`${baseHref}?cls=race-center`}
            className={`${pillBase} ${cls === "race-center" ? pillOn : pillOff} border border-red-700/40 text-red-200`}
          >
            📝 Race Center
          </Link>
        )}
        {!isResultsOnlyLeague(slug) && (
          <>
            <span className="mx-2 text-zinc-700" aria-hidden="true">|</span>
            <Link
              href={`/leagues/${slug}/seasons/${seasonId}/standings`}
              className={`${pillBase} ${pillOff}`}
            >
              {standingsLabel(slug)} →
            </Link>
          </>
        )}
      </div>

      {round.resultJsonBlobUrl && (
        <div className="rounded border border-zinc-800 bg-zinc-900/50 p-3 text-xs">
          <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            Source files
          </div>
          <a
            href={round.resultJsonBlobUrl}
            target="_blank"
            rel="noopener noreferrer"
            download="eventresult.json"
            className="text-orange-300 underline hover:text-orange-200"
          >
            ⬇ eventresult.json
          </a>
          <p className="mt-1 text-[10px] text-zinc-600">
            The raw iRacing results file imported for this round.
          </p>
        </div>
      )}

      {cls === "race-center" && round.raceCenter && round.raceCenter.publishedAt && (
        <RaceCenterView
          raceCenter={round.raceCenter}
          raceResults={round.raceResults}
          roundName={round.name}
          roundNumber={round.roundNumber}
          startsAt={round.startsAt}
        />
      )}

      {cls !== "race-center" && (
      <>
      <section>
        <h2 className="mb-3 text-lg font-semibold">Race results</h2>
        {allRows.length === 0 && !hasTeamData ? (
          <EmptyState
            icon={<FlagIcon />}
            title="No results entered yet"
            description="Once race results are imported, they will appear here."
          />
        ) : cls === "teams" && selectedTeamClass ? (
          <>
          {(() => {
            const w = teamOfTheDay?.winners.find(
              (x) => x.carClassShortCode === selectedTeamClass.shortCode
            );
            if (!w) return null;
            return (
              <section className="mb-4 rounded border border-[#ff6b35]/40 bg-[#ff6b35]/[0.07] p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <div className="flex items-baseline gap-2">
                    <span className="text-xs uppercase tracking-widest text-[#ff6b35]">
                      Team of the Day
                    </span>
                    <span className="font-display text-lg font-semibold">{w.teamName}</span>
                  </div>
                  <span className="text-xs text-zinc-400">{w.carClassName}</span>
                </div>
                <p className="mt-1 text-sm text-zinc-300">{w.reason}</p>
                <p className="mt-2 text-xs text-zinc-500">
                  {w.metrics.classStartPosition != null && w.metrics.classFinishPosition != null
                    ? `Klassenrang ${w.metrics.classStartPosition} → ${w.metrics.classFinishPosition} · `
                    : ""}
                  {w.metrics.laps} Runden · {w.metrics.incidents} Incidents
                  {w.metrics.incidentsPerLap != null
                    ? ` (${w.metrics.incidentsPerLap.toFixed(2)} pro Runde)`
                    : ""}
                </p>
              </section>
            );
          })()}
          <RoundTeamRaceTable
            teamResults={teamResultsForRound.filter(
              (tr) => tr.carClass?.id === selectedTeamClass.id
            )}
            raceResultByRegId={raceResultByRegId}
            fprByTeamAndClass={fprByTeamAndClass}
            selectedClassId={selectedTeamClass.id}
            pointsTable={seasonPointsTable}
            scoring={teamScoringFlags}
          />
          </>
        ) : cls === "teams" ? (
          <RoundTeamSection teamResults={teamResultsForRound} />
        ) : cls === "quali" ? (
          <QualifyingTable rows={aggRows} isMulticlass={isMulticlass} proAmEnabled={proAmEnabled} />
        ) : cls === "team" ? (
          <TeamView
            teams={teamRows}
            isMulticlass={isMulticlass}
            isMultiRace={isMultiRace}
            bestN={teamBestN}
            rawOnly={teamRawOnly}
            perRoundCombined={teamPerRoundCombined}
          />
        ) : cls === "race1" ? (
          <ResultsTable
            rows={race1Rows}
            isMulticlass={isMulticlass}
            proAmEnabled={proAmEnabled}
            renumberWithinGroup={false}
            heading="Race 1"
            classRacePoints={classRacePointsByResult}
            includeParticipation={false}
          />
        ) : cls === "race2" ? (
          <ResultsTable
            rows={race2Rows}
            isMulticlass={isMulticlass}
            proAmEnabled={proAmEnabled}
            renumberWithinGroup={false}
            heading="Race 2"
            classRacePoints={classRacePointsByResult}
            includeParticipation={false}
          />
        ) : cls === "pro" ? (
          <ResultsTable
            rows={proRows}
            isMulticlass={false}
            renumberWithinGroup
            classRacePoints={classRacePointsByResult}
            includeParticipation={true}
          />
        ) : cls === "am" ? (
          <ResultsTable
            rows={amRows}
            isMulticlass={false}
            renumberWithinGroup
            classRacePoints={classRacePointsByResult}
            includeParticipation={true}
          />
        ) : cls === "gdc" ? (
          <ResultsTable
            rows={gdcRows}
            isMulticlass={false}
            renumberWithinGroup
            classRacePoints={gdcRacePointsByResult}
            includeParticipation={true}
          />
        ) : isMultiRace ? (
          <CombinedMultiRaceTable
            rows={aggRows}
            isMulticlass={isMulticlass}
            racesPerRound={racesPerRound}
            classRacePoints={classRacePointsByResult}
          />
        ) : (
          // Combined tab: overall-position points (P1=35, P2=33, …) for the
          // whole field, NOT class-relative. Pass classRacePoints={null} so the
          // Pts column uses the stored overall-position rawPointsAwarded. The
          // Pro/Am tabs (above) keep the class-relative map.
          <ResultsTable
            rows={allRows}
            isMulticlass={isMulticlass}
            proAmEnabled={proAmEnabled}
            renumberWithinGroup={false}
            winnerTotalTimeMs={combinedWinner?.totalTimeMs ?? null}
            classRacePoints={null}
            includeParticipation={includeParticipationInCombined}
          />
        )}
        {introRaceCount > 0 && (
          <p className="mt-2 text-xs text-zinc-500">
            “—” in the class column: introduction race of a driver not yet
            classified Pro or Am. It counts for the result, not for points.
          </p>
        )}
      </section>

      {hasTeamData && selectedTeamClass && (
        <section>
          <h2 className="mb-3 text-lg font-semibold">Qualifying — {selectedTeamClass.name}</h2>
          <RoundTeamQualiTable
            teamResults={teamResultsForRound.filter(
              (tr) => tr.carClass?.id === selectedTeamClass.id
            )}
            raceResultByRegId={raceResultByRegId}
            fprByTeamAndClass={fprByTeamAndClass}
            selectedClassId={selectedTeamClass.id}
            pointsTable={seasonPointsTable}
            scoring={teamScoringFlags}
          />
        </section>
      )}

      {!hasTeamData && round.fprAwards.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-semibold">FPR awards</h2>
          <div className="overflow-hidden rounded border border-zinc-800">
            <table className="w-full text-sm">
              <thead className="bg-zinc-900 text-left text-zinc-400">
                <tr>
                  <th className="px-3 py-2 driver-col">Team</th>
                  {isMulticlass && <th className="px-3 py-2">Class</th>}
                  <th className="px-3 py-2 text-right">Team incidents</th>
                  <th className="px-3 py-2 text-right">FPR pts</th>
                </tr>
              </thead>
              <tbody>
                {round.fprAwards.map((a) => (
                  <tr key={a.id} className="border-t border-zinc-800">
                    <td className="px-3 py-2 font-medium driver-col">{a.team.name}</td>
                    {isMulticlass && (
                      <td className="px-3 py-2 text-zinc-400">
                        {a.carClass?.name ?? "—"}
                      </td>
                    )}
                    <td className="px-3 py-2 text-right text-zinc-400 tabular-nums">
                      {a.teamIncidentTotal}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold text-orange-400 tabular-nums">
                      {a.fprPointsAwarded}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      </>
      )}
      </>
      )}
    </div>
  );
}

type Row = {
  id: string;
  raceNumber: number;
  finishStatus: string;
  finishPosition: number;
  startPosition: number | null;
  qualifyingTimeMs: number | null;
  bestLapTimeMs: number | null;
  totalTimeMs: number | null;
  lapsCompleted: number;
  incidents: number;
  rawPointsAwarded: number;
  participationPointsAwarded: number;
  manualPenaltyPoints: number;
  registration: {
    startNumber: string | null;
    user: { firstName: string | null; lastName: string | null; countryCode: string | null };
    team: { name: string } | null;
    carClass: { name: string } | null;
    proAmClass: "PRO" | "AM" | null;
    excludedAt: Date | null;
    retiredAt: Date | null;
  };
};


function ResultsTable({
  rows,
  isMulticlass,
  proAmEnabled = false,
  renumberWithinGroup,
  winnerTotalTimeMs = null,
  heading = null,
  classRacePoints = null,
  includeParticipation = true,
}: {
  rows: Row[];
  isMulticlass: boolean;
  /** Show the driver's Pro/Am tier in the Class column (priority over car class). */
  proAmEnabled?: boolean;
  renumberWithinGroup: boolean;
  winnerTotalTimeMs?: number | null;
  heading?: string | null;
  /** Pro/Am class-relative race points by result id. When provided,
   * the Pts column uses these instead of the stored (overall-position)
   * rawPointsAwarded so it matches the standings. */
  classRacePoints?: Map<string, number> | null;
  /** When false, participation points are excluded from the Pts column.
   * Mirrors ScoringSystem.participationInCombined. Pro/Am tabs always
   * pass true (matches standings classTotal). */
  includeParticipation?: boolean;
}) {
  const groupWinnerTotalTimeMs = renumberWithinGroup
    ? rows.find(
        (r) => r.finishStatus === "CLASSIFIED" && r.totalTimeMs != null
      )?.totalTimeMs ?? null
    : winnerTotalTimeMs;
  // A disqualification takes the driver out of the classification, so the
  // Pos column must close the gap he leaves — exactly what the scoring engine
  // does with the points (see recomputeClassificationPointsForRound). Without
  // this, a DQ'd P4 left the next man showing "P5" while scoring P4's points.
  // Only kicks in when this table actually contains a DSQ, so untouched
  // results keep their raw iRacing positions.
  const renumberAfterDsq = rows.some((r) => r.finishStatus === "DSQ");
  const renumber = renumberWithinGroup || renumberAfterDsq;
  let classifiedCount = 0;
  return (
    <div className="overflow-x-auto rounded border border-zinc-800">
      {heading && (
        <div className="bg-zinc-900 px-3 py-2 text-xs font-semibold uppercase tracking-wider text-zinc-300">
          {heading}
        </div>
      )}
      <table className="w-full text-sm freeze-driver-col">
        <thead className="bg-zinc-900 text-left text-zinc-400">
          <tr>
            <th className="px-3 py-2">Pos</th>
            <th className="px-3 py-2">Grid</th>
            <th className="px-3 py-2">#</th>
            <th className="px-3 py-2 driver-col">Driver</th>
            <th className="px-3 py-2">Team</th>
            {(isMulticlass || proAmEnabled) && <th className="px-3 py-2">Class</th>}
            <th className="px-3 py-2 text-right">Laps</th>
            <th className="px-3 py-2 text-right">Time</th>
            <th className="px-3 py-2 text-right">Quali</th>
            <th className="px-3 py-2 text-right">Best lap</th>
            <th className="px-3 py-2 text-right">Inc</th>
            <th className="px-3 py-2 text-right">Pts</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const racePts = classRacePoints
              ? classRacePoints.get(r.id) ?? r.rawPointsAwarded
              : r.rawPointsAwarded;
            const total =
              racePts +
              (includeParticipation ? r.participationPointsAwarded : 0) -
              r.manualPenaltyPoints;
            const gap =
              groupWinnerTotalTimeMs && r.totalTimeMs
                ? r.totalTimeMs - groupWinnerTotalTimeMs
                : null;
            let displayPos: string | number = r.finishStatus;
            if (r.finishStatus === "CLASSIFIED") {
              if (renumber) {
                classifiedCount += 1;
                displayPos = classifiedCount;
              } else {
                displayPos = r.finishPosition;
              }
            }
            return (
              <tr
                key={r.id}
                className="border-t border-zinc-800 hover:bg-zinc-900"
              >
                <td className="px-3 py-2 font-medium">{displayPos}</td>
                <td className="px-3 py-2 text-zinc-500">
                  {r.startPosition ?? "—"}
                </td>
                <td className="px-3 py-2 text-zinc-500">
                  {r.registration.startNumber ?? "—"}
                </td>
                <td
                  className={`px-3 py-2 driver-col ${r.registration.excludedAt || r.registration.retiredAt ? "text-zinc-500 line-through decoration-red-500/60" : ""}`}
                >
                  <CountryFlag code={r.registration.user.countryCode} />
                  {r.registration.user.firstName}{" "}
                  {r.registration.user.lastName}
                  {r.registration.excludedAt && (
                    <span className="ml-2 rounded bg-red-950 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-red-300 no-underline">
                      Excluded
                    </span>
                  )}
                  {r.registration.retiredAt && !r.registration.excludedAt && (
                    <span className="ml-2 rounded bg-amber-950 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-amber-300 no-underline">
                      Retired
                    </span>
                  )}
                </td>
                <td className="px-3 py-2 text-zinc-400">
                  {r.registration.team?.name ?? "—"}
                </td>
                {(isMulticlass || proAmEnabled) && (
                  <td className="px-3 py-2 text-zinc-400">
                    {proAmEnabled
                      ? <ProAmBadge cls={r.registration.proAmClass} />
                      : (r.registration.carClass?.name ?? "—")}
                  </td>
                )}
                <td className="px-3 py-2 text-right text-zinc-400">
                  {r.lapsCompleted}
                </td>
                <td className="px-3 py-2 text-right text-zinc-400 tabular-nums">
                  {r.finishStatus === "CLASSIFIED" && r.totalTimeMs
                    ? formatMsToTime(r.totalTimeMs)
                    : r.finishStatus === "CLASSIFIED" && gap != null
                      ? `+${formatMsToTime(gap)}`
                      : "—"}
                </td>
                <td className="px-3 py-2 text-right text-zinc-400 tabular-nums">
                  {formatMsToTime(r.qualifyingTimeMs) || "—"}
                </td>
                <td className="px-3 py-2 text-right text-zinc-400 tabular-nums">
                  {formatMsToTime(r.bestLapTimeMs) || "—"}
                </td>
                <td className="px-3 py-2 text-right text-zinc-400">
                  {r.incidents}
                </td>
                <td className="px-3 py-2 text-right font-semibold text-orange-400">
                  {total}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

type Agg = {
  registrationId: string;
  rows: Row[];
  raceResultsByNumber: Map<number, Row>;
  racePoints: number;
  combinedRacePoints: number;     // overall-position race points (always)
  participationPoints: number;
  penaltyPoints: number;
  totalPoints: number;
  combinedTotalPoints: number;    // total using combinedRacePoints
  teamRoundPoints: number;        // contribution to the TEAM standings
  incidents: number;
  fprPoints: number;              // driver FPR for the round (0 if off)
};

function CombinedMultiRaceTable({
  rows,
  isMulticlass,
  racesPerRound,
  classRacePoints = null,
}: {
  rows: Agg[];
  isMulticlass: boolean;
  racesPerRound: number;
  /** Pro/Am class-relative race points by result id (see ResultsTable). */
  classRacePoints?: Map<string, number> | null;
}) {
  const raceNumbers = Array.from({ length: racesPerRound }, (_, i) => i + 1);
  // Same rule as ResultsTable: once a race contains a DSQ the classified
  // finishers of THAT race are renumbered 1..N, so the R1/R2 pos columns agree
  // with the points next to them.
  const renumberedPosByResultId = new Map<string, number>();
  for (const n of raceNumbers) {
    const inRace = rows
      .map((a) => a.raceResultsByNumber.get(n))
      .filter((r): r is NonNullable<typeof r> => !!r);
    if (!inRace.some((r) => r.finishStatus === "DSQ")) continue;
    inRace
      .filter((r) => r.finishStatus === "CLASSIFIED")
      .sort((a, b) => a.finishPosition - b.finishPosition)
      .forEach((r, i) => renumberedPosByResultId.set(r.id, i + 1));
  }
  return (
    <div className="overflow-x-auto rounded border border-zinc-800">
      <table className="w-full text-sm freeze-driver-col">
        <thead className="bg-zinc-900 text-left text-zinc-400">
          <tr>
            <th className="px-3 py-2">Pos</th>
            <th className="px-3 py-2">#</th>
            <th className="px-3 py-2 driver-col">Driver</th>
            <th className="px-3 py-2">Team</th>
            {isMulticlass && <th className="px-3 py-2">Class</th>}
            {raceNumbers.map((n) => (
              <th key={n} className="px-3 py-2 text-right">
                R{n} pos
              </th>
            ))}
            {raceNumbers.map((n) => (
              <th key={`p${n}`} className="px-3 py-2 text-right">
                R{n} pts
              </th>
            ))}
            <th className="px-3 py-2 text-right">Bonus</th>
            <th className="px-3 py-2 text-right">Pen</th>
            <th className="px-3 py-2 text-right">Inc</th>
            <th className="px-3 py-2 text-right">Total</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((a, idx) => {
            const sample = a.rows[0];
            return (
              <tr
                key={a.registrationId}
                className="border-t border-zinc-800 hover:bg-zinc-900"
              >
                <td className="px-3 py-2 font-medium">{idx + 1}</td>
                <td className="px-3 py-2 text-zinc-500">
                  {sample.registration.startNumber ?? "—"}
                </td>
                <td
                  className={`px-3 py-2 driver-col ${sample.registration.excludedAt || sample.registration.retiredAt ? "text-zinc-500 line-through decoration-red-500/60" : ""}`}
                >
                  <CountryFlag code={sample.registration.user.countryCode} />
                  {sample.registration.user.firstName}{" "}
                  {sample.registration.user.lastName}
                  {sample.registration.excludedAt && (
                    <span className="ml-2 rounded bg-red-950 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-red-300 no-underline">
                      Excluded
                    </span>
                  )}
                  {sample.registration.retiredAt && !sample.registration.excludedAt && (
                    <span className="ml-2 rounded bg-amber-950 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-amber-300 no-underline">
                      Retired
                    </span>
                  )}
                </td>
                <td className="px-3 py-2 text-zinc-400">
                  {sample.registration.team?.name ?? "—"}
                </td>
                {isMulticlass && (
                  <td className="px-3 py-2 text-zinc-400">
                    {sample.registration.carClass?.name ?? "—"}
                  </td>
                )}
                {raceNumbers.map((n) => {
                  const r = a.raceResultsByNumber.get(n);
                  return (
                    <td
                      key={n}
                      className="px-3 py-2 text-right text-zinc-400 tabular-nums"
                    >
                      {r
                        ? r.finishStatus === "CLASSIFIED"
                          ? renumberedPosByResultId.get(r.id) ??
                            r.finishPosition
                          : r.finishStatus
                        : "—"}
                    </td>
                  );
                })}
                {raceNumbers.map((n) => {
                  const r = a.raceResultsByNumber.get(n);
                  return (
                    <td
                      key={`p${n}`}
                      className="px-3 py-2 text-right text-zinc-300 tabular-nums"
                    >
                      {r
                        ? classRacePoints
                          ? classRacePoints.get(r.id) ?? r.rawPointsAwarded
                          : r.rawPointsAwarded
                        : 0}
                    </td>
                  );
                })}
                <td className="px-3 py-2 text-right text-emerald-400 tabular-nums">
                  {(a.participationPoints + a.fprPoints) || ""}
                </td>
                <td className="px-3 py-2 text-right text-red-400 tabular-nums">
                  {a.penaltyPoints ? `−${a.penaltyPoints}` : ""}
                </td>
                <td className="px-3 py-2 text-right text-zinc-400 tabular-nums">
                  {a.incidents}
                </td>
                <td className="px-3 py-2 text-right font-bold text-orange-400 tabular-nums">
                  {a.totalPoints}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function TeamView({
  teams,
  isMulticlass,
  isMultiRace,
  bestN,
  rawOnly,
  perRoundCombined,
}: {
  teams: {
    teamName: string;
    drivers: Agg[];
    topNTotal: number;
    bestFinish: number | null;
    countingIds: Set<string>;
  }[];
  isMulticlass: boolean;
  isMultiRace: boolean;
  /** Season.teamScoringBestN (Infinity = every driver counts). */
  bestN: number;
  /** Season.teamScoringRawOnly — participation/bonus never counts. */
  rawOnly: boolean;
  /** Combined Cup: best N per ROUND instead of best N per RACE. */
  perRoundCombined: boolean;
}) {
  const bestNLabel = Number.isFinite(bestN) ? String(bestN) : "all";
  const bonusCounts = !rawOnly && !perRoundCombined;
  if (teams.length === 0) {
    return (
      <p className="text-sm text-zinc-500">
        No team scored in this round — every entrant raced without a team.
      </p>
    );
  }
  return (
    <div className="space-y-2">
      <p className="text-xs text-zinc-500">
        Team total = the best {bestNLabel} drivers&apos;{" "}
        {perRoundCombined
          ? "combined round results"
          : isMultiRace
            ? "results in each race, summed over the round"
            : "results"}
        , scored on COMBINED (overall) finishing position — not Pro/Am class
        rank
        {bonusCounts ? "" : ", race points only (no participation bonus)"}.
        Matches the season Team championship. Drivers without a team are not a
        team and score no team points. Click a team to expand its drivers.
      </p>
      {teams.map((team, i) => (
        <details
          key={team.teamName}
          className="overflow-hidden rounded border border-zinc-800"
        >
          <summary className="flex cursor-pointer flex-wrap items-center gap-3 bg-zinc-900 px-3 py-2 hover:bg-zinc-800">
            <span className="w-8 text-right font-medium tabular-nums text-zinc-300">
              {i + 1}
            </span>
            <span className="flex-1 font-medium">{team.teamName}</span>
            <span className="text-xs text-zinc-500">
              {team.drivers.length}{" "}
              {team.drivers.length === 1 ? "driver" : "drivers"}
            </span>
            <span className="text-xs text-zinc-400">
              Best P{team.bestFinish ?? "—"}
            </span>
            <span className="font-semibold text-orange-400 tabular-nums">
              Top {bestNLabel}: {team.topNTotal} pts
            </span>
          </summary>
          <div className="overflow-x-auto">
          <table className="w-full text-sm freeze-driver-col">
            <thead className="bg-zinc-950 text-left text-xs text-zinc-500">
              <tr>
                <th className="px-3 py-1.5 driver-col">Driver</th>
                {isMulticlass && <th className="px-3 py-1.5">Class</th>}
                <th className="px-3 py-1.5 text-right">Inc</th>
                <th className="px-3 py-1.5 text-right">Race pts</th>
                <th className="px-3 py-1.5 text-right">Bonus</th>
                <th className="px-3 py-1.5 text-right">Pen</th>
                <th className="px-3 py-1.5 text-right">Total</th>
                <th className="px-3 py-1.5 text-right">Counts</th>
              </tr>
            </thead>
            <tbody>
              {team.drivers.map((a) => {
                const sample = a.rows[0];
                const inTopN = team.countingIds.has(a.registrationId);
                // The deduction actually applied by the team formula, derived
                // so the row always adds up: race pts (+ bonus) − pen = total.
                const teamPenalty =
                  a.combinedRacePoints +
                  (bonusCounts ? a.participationPoints : 0) -
                  a.teamRoundPoints;
                return (
                  <tr
                    key={a.registrationId}
                    className="border-t border-zinc-800"
                  >
                    <td
                      className={`px-3 py-1.5 driver-col ${sample.registration.excludedAt || sample.registration.retiredAt ? "text-zinc-500 line-through decoration-red-500/60" : ""}`}
                    >
                      <CountryFlag code={sample.registration.user.countryCode} />
                      {sample.registration.user.firstName}{" "}
                      {sample.registration.user.lastName}
                      {sample.registration.excludedAt && (
                        <span className="ml-2 rounded bg-red-950 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-red-300 no-underline">
                          Excluded
                        </span>
                      )}
                      {sample.registration.retiredAt && !sample.registration.excludedAt && (
                        <span className="ml-2 rounded bg-amber-950 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-amber-300 no-underline">
                          Retired
                        </span>
                      )}
                    </td>
                    {isMulticlass && (
                      <td className="px-3 py-1.5 text-zinc-400">
                        {sample.registration.carClass?.name ?? "—"}
                      </td>
                    )}
                    <td className="px-3 py-1.5 text-right text-zinc-400">
                      {a.incidents}
                    </td>
                    <td className="px-3 py-1.5 text-right text-zinc-300 tabular-nums">
                      {a.combinedRacePoints}
                    </td>
                    <td
                      className={`px-3 py-1.5 text-right tabular-nums ${bonusCounts ? "text-emerald-400" : "text-zinc-600 line-through"}`}
                      title={
                        bonusCounts
                          ? undefined
                          : "Participation bonus does not count toward team points in this season"
                      }
                    >
                      {a.participationPoints || ""}
                    </td>
                    <td className="px-3 py-1.5 text-right text-red-400 tabular-nums">
                      {teamPenalty > 0 ? `−${teamPenalty}` : ""}
                    </td>
                    <td className="px-3 py-1.5 text-right font-semibold text-orange-400 tabular-nums">
                      {a.teamRoundPoints}
                    </td>
                    <td className="px-3 py-1.5 text-right">
                      {inTopN ? (
                        <span className="text-orange-400">✓</span>
                      ) : (
                        <span className="text-zinc-600">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        </details>
      ))}
    </div>
  );
}

function QualifyingTable({
  rows,
  isMulticlass,
  proAmEnabled = false,
}: {
  rows: Agg[];
  isMulticlass: boolean;
  proAmEnabled?: boolean;
}) {
  // For each driver, take the smallest non-null qualifyingTimeMs across
  // their RaceResult rows (in multi-race rounds R1 and R2 carry the same
  // value; for single-race it's just the one row).
  const drivers = rows
    .map((a) => {
      const sample = a.rows[0];
      let bestQuali: number | null = null;
      for (const r of a.rows) {
        if (
          r.qualifyingTimeMs != null &&
          (bestQuali == null || r.qualifyingTimeMs < bestQuali)
        ) {
          bestQuali = r.qualifyingTimeMs;
        }
      }
      return {
        registrationId: a.registrationId,
        firstName: sample.registration.user.firstName,
        lastName: sample.registration.user.lastName,
        countryCode: sample.registration.user.countryCode ?? null,
        startNumber: sample.registration.startNumber,
        teamName: sample.registration.team?.name ?? null,
        carClassName: sample.registration.carClass?.name ?? null,
        proAmClass: sample.registration.proAmClass,
        qualifyingTimeMs: bestQuali,
        excludedAt: sample.registration.excludedAt,
        retiredAt: sample.registration.retiredAt,
      };
    })
    .sort((a, b) => {
      const at = a.qualifyingTimeMs ?? Number.POSITIVE_INFINITY;
      const bt = b.qualifyingTimeMs ?? Number.POSITIVE_INFINITY;
      return at - bt;
    });

  if (drivers.length === 0) {
    return null;
  }
  const pole = drivers[0]?.qualifyingTimeMs ?? null;

  return (
    <div className="overflow-x-auto rounded border border-zinc-800">
      <table className="w-full text-sm freeze-driver-col">
        <thead className="bg-zinc-900 text-left text-zinc-400">
          <tr>
            <th className="px-3 py-2">Pos</th>
            <th className="px-3 py-2">#</th>
            <th className="px-3 py-2 driver-col">Driver</th>
            <th className="px-3 py-2">Team</th>
            {(isMulticlass || proAmEnabled) && <th className="px-3 py-2">Class</th>}
            <th className="px-3 py-2 text-right">Quali time</th>
            <th className="px-3 py-2 text-right">Gap to pole</th>
          </tr>
        </thead>
        <tbody>
          {drivers.map((d, i) => {
            const gap =
              pole != null && d.qualifyingTimeMs != null
                ? d.qualifyingTimeMs - pole
                : null;
            return (
              <tr
                key={d.registrationId}
                className="border-t border-zinc-800 hover:bg-zinc-900"
              >
                <td className="px-3 py-2 font-medium">
                  {d.qualifyingTimeMs != null ? i + 1 : "—"}
                </td>
                <td className="px-3 py-2 text-zinc-500">
                  {d.startNumber ?? "—"}
                </td>
                <td
                  className={`px-3 py-2 driver-col ${d.excludedAt || d.retiredAt ? "text-zinc-500 line-through decoration-red-500/60" : ""}`}
                >
                  <CountryFlag code={d.countryCode} />
                  {d.firstName} {d.lastName}
                  {d.excludedAt && (
                    <span className="ml-2 rounded bg-red-950 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-red-300 no-underline">
                      Excluded
                    </span>
                  )}
                  {d.retiredAt && !d.excludedAt && (
                    <span className="ml-2 rounded bg-amber-950 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-amber-300 no-underline">
                      Retired
                    </span>
                  )}
                </td>
                <td className="px-3 py-2 text-zinc-400">
                  {d.teamName ?? "—"}
                </td>
                {(isMulticlass || proAmEnabled) && (
                  <td className="px-3 py-2 text-zinc-400">
                    {proAmEnabled
                      ? <ProAmBadge cls={d.proAmClass} />
                      : (d.carClassName ?? "—")}
                  </td>
                )}
                <td className="px-3 py-2 text-right text-zinc-300 tabular-nums">
                  {formatMsToTime(d.qualifyingTimeMs) || "—"}
                </td>
                <td className="px-3 py-2 text-right text-zinc-500 tabular-nums">
                  {gap != null && gap > 0
                    ? "+" + formatMsToTime(gap)
                    : gap === 0
                      ? "pole"
                      : "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}


function ReportButton({
  href,
  window: w,
  isSteward = false,
}: {
  href: string;
  window: ReturnType<typeof protestWindowState>;
  /** Stewards bypass the protest window (createIncidentReport lets them),
   *  so they must keep a working link even when it is shut for drivers. */
  isSteward?: boolean;
}) {
  if (isSteward && w.status !== "OPEN") {
    return (
      <a
        href={href}
        title="Stewards can file outside the reporting window"
        className="rounded border border-orange-500/60 bg-orange-500/10 px-3 py-1.5 text-sm font-medium text-orange-200 hover:bg-orange-500/20"
      >
        ⚑ File as steward
      </a>
    );
  }
  if (w.status === "COOLDOWN" && w.minutesUntilOpen != null) {
    return (
      <span
        title={w.opensAt ? `Window opens at ${w.opensAt.toLocaleString()}` : "Cool-down"}
        className="cursor-not-allowed rounded border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-sm font-medium text-zinc-400"
      >
        Reporting opens in {formatCountdown(w.minutesUntilOpen)}
      </span>
    );
  }
  if (w.status === "CLOSED") {
    return (
      <span
        title={w.closesAt ? `Window closed at ${w.closesAt.toLocaleString()}` : "Closed"}
        className="cursor-not-allowed rounded border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-sm font-medium text-zinc-500"
      >
        Reporting closed
      </span>
    );
  }
  if (w.status === "OPEN" && w.minutesRemaining != null) {
    return (
      <a
        href={href}
        className="rounded border border-orange-500/60 bg-orange-500/10 px-3 py-1.5 text-sm font-medium text-orange-200 hover:bg-orange-500/20"
      >
        ⚑ Report incident
        <span className="ml-1 text-xs text-orange-300/80">
          · closes in {formatCountdown(w.minutesRemaining)}
        </span>
      </a>
    );
  }
  return (
    <a
      href={href}
      className="rounded border border-orange-500/60 bg-orange-500/10 px-3 py-1.5 text-sm font-medium text-orange-200 hover:bg-orange-500/20"
    >
      ⚑ Report incident
    </a>
  );
}


interface ByCarRow {
  registrationId: string;
  raceNumber: number;
  finishPosition: number;
  finishStatus: string;
  rawPointsAwarded: number;
  participationPointsAwarded: number;
  manualPenaltyPoints: number;
  carId: string | null;
  carName: string | null;
  driverFirstName: string | null;
  driverLastName: string | null;
  countryCode: string | null;
  startNumber: string | null;
}

function ByCarSection({
  allRows,
  isMultiRace,
  includeParticipation = true,
}: {
  allRows: ByCarRow[];
  isMultiRace: boolean;
  /** Mirrors ScoringSystem.participationInCombined. */
  includeParticipation?: boolean;
}) {
  // Group results by carId. Drivers without a carId go into "Unassigned".
  const byCar = new Map<string, { carName: string; rows: ByCarRow[] }>();
  for (const r of allRows) {
    const key = r.carId ?? "__none__";
    const name = r.carName ?? "Unassigned";
    if (!byCar.has(key)) byCar.set(key, { carName: name, rows: [] });
    byCar.get(key)!.rows.push(r);
  }
  // Order cars alphabetically; "Unassigned" last.
  const carEntries = [...byCar.entries()].sort(([ak, av], [bk, bv]) => {
    if (ak === "__none__") return 1;
    if (bk === "__none__") return -1;
    return av.carName.localeCompare(bv.carName);
  });

  if (carEntries.length === 0) {
    return (
      <p className="rounded border border-zinc-800 bg-zinc-900 p-4 text-sm text-zinc-400">
        No car-tagged results yet for this round. Re-import via iRacing JSON to
        populate cars.
      </p>
    );
  }

  return (
    <section className="space-y-4">
      {carEntries.map(([key, { carName, rows }]) => {
        // For each driver-in-this-car, show their finish in each race number.
        const byDriver = new Map<string, ByCarRow[]>();
        for (const r of rows) {
          const list = byDriver.get(r.registrationId) ?? [];
          list.push(r);
          byDriver.set(r.registrationId, list);
        }
        // Pick the BEST finish across races for sorting.
        const drivers = [...byDriver.entries()]
          .map(([regId, rs]) => {
            const best = Math.min(...rs.map((r) => r.finishPosition));
            const points = rs.reduce(
              (sum, r) =>
                sum +
                r.rawPointsAwarded +
                (includeParticipation ? r.participationPointsAwarded : 0) -
                r.manualPenaltyPoints,
              0
            );
            const head = rs[0];
            return { regId, rs, best, points, head };
          })
          .sort((a, b) => b.points - a.points || a.best - b.best);

        return (
          <details
            key={key}
            open
            className="rounded border border-zinc-800 bg-zinc-900/50"
          >
            <summary className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 hover:bg-zinc-900">
              <span className="font-display text-base font-semibold">
                {carName}
              </span>
              <span className="text-xs text-zinc-500">
                {drivers.length} driver{drivers.length === 1 ? "" : "s"}
              </span>
            </summary>
            <div className="overflow-x-auto border-t border-zinc-800">
              <table className="w-full text-sm freeze-driver-col">
                <thead className="text-left text-xs uppercase tracking-wider text-zinc-500">
                  <tr>
                    <th className="px-3 py-2 w-10">Pos</th>
                    <th className="px-3 py-2 driver-col">Driver</th>
                    {isMultiRace ? (
                      <>
                        <th className="px-3 py-2 text-center">R1</th>
                        <th className="px-3 py-2 text-center">R2</th>
                      </>
                    ) : (
                      <th className="px-3 py-2 text-center">Finish</th>
                    )}
                    <th className="px-3 py-2 text-right">Points</th>
                  </tr>
                </thead>
                <tbody>
                  {drivers.map((d, i) => {
                    const r1 = d.rs.find((r) => r.raceNumber === 1);
                    const r2 = d.rs.find((r) => r.raceNumber === 2);
                    const fmt = (r: ByCarRow | undefined) =>
                      !r
                        ? "—"
                        : r.finishStatus !== "CLASSIFIED"
                          ? r.finishStatus
                          : "P" + r.finishPosition;
                    return (
                      <tr
                        key={d.regId}
                        className="border-t border-zinc-800"
                      >
                        <td className="px-3 py-2 font-medium">{i + 1}</td>
                        <td className="px-3 py-2 driver-col">
                          <span className="inline-flex items-center gap-2">
                            {d.head.startNumber != null && (
                              <span className="text-xs text-zinc-500">
                                #{d.head.startNumber}
                              </span>
                            )}
                            <span>
                              {d.head.driverFirstName} {d.head.driverLastName}
                            </span>
                          </span>
                        </td>
                        {isMultiRace ? (
                          <>
                            <td className="px-3 py-2 text-center text-zinc-300">
                              {fmt(r1)}
                            </td>
                            <td className="px-3 py-2 text-center text-zinc-300">
                              {fmt(r2)}
                            </td>
                          </>
                        ) : (
                          <td className="px-3 py-2 text-center text-zinc-300">
                            {fmt(r1 ?? r2)}
                          </td>
                        )}
                        <td className="px-3 py-2 text-right font-semibold tabular-nums">
                          {d.points}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </details>
        );
      })}
    </section>
  );
}


interface RoundTeamRow {
  id: string;
  teamId: string;
  finishPosition: number;
  classPosition: number | null;
  lapsCompleted: number;
  raceDistancePct: number;
  totalIncidents: number;
  finishStatus: string;
  totalTimeMs: number | null;
  bestLapTimeMs: number | null;
  rawPointsAwarded: number;
  participationPointsAwarded: number;
  correctionPoints: number;
  manualPenaltyPoints: number;
  /** Steward penalty points attributed to this entry (IEC); 0 elsewhere. */
  stewardPenaltyPoints: number;
  team: { id: string; name: string };
  carClass: { id: string; name: string; shortCode: string; displayOrder: number } | null;
  participations: Array<{
    id: string;
    lapsCompleted: number;
    lapsLed: number;
    incidents: number;
    iRating: number | null;
    finishStatus: string;
    registration: {
      id: string;
      user: {
        firstName: string | null;
        lastName: string | null;
        countryCode: string | null;
      };
    };
  }>;
}

function flagFor(code: string | null | undefined): string {
  if (!code || code.length !== 2) return "";
  const cps = [...code.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65);
  return String.fromCodePoint(...cps);
}

function RoundTeamSection({ teamResults }: { teamResults: RoundTeamRow[] }) {
  // Group by carClassId
  const byClass = new Map<string, { name: string; short: string; order: number; rows: RoundTeamRow[] }>();
  for (const r of teamResults) {
    const cid = r.carClass?.id ?? "__none__";
    if (!byClass.has(cid)) {
      byClass.set(cid, {
        name: r.carClass?.name ?? "Unassigned",
        short: r.carClass?.shortCode ?? "—",
        order: r.carClass?.displayOrder ?? 999,
        rows: [],
      });
    }
    byClass.get(cid)!.rows.push(r);
  }
  const groups = [...byClass.entries()].sort(([, a], [, b]) => a.order - b.order || a.name.localeCompare(b.name));

  return (
    <section className="space-y-4">
      {groups.map(([cid, g]) => (
        <details
          key={cid}
          open
          className="rounded border border-zinc-800 bg-zinc-900/50"
        >
          <summary className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 hover:bg-zinc-900">
            <span className="flex items-center gap-3">
              <span className="rounded bg-zinc-800 px-2 py-0.5 text-xs text-zinc-300">
                {g.short}
              </span>
              <span className="font-display text-base font-semibold">{g.name}</span>
              <span className="text-xs text-zinc-500">
                ({g.rows.length} team{g.rows.length === 1 ? "" : "s"})
              </span>
            </span>
          </summary>
          <div className="divide-y divide-zinc-800 border-t border-zinc-800">
            {g.rows.map((r) => (
              <div key={r.id} className="px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="rounded bg-zinc-800 px-2 py-0.5 text-xs font-bold text-zinc-200">
                      {r.classPosition != null ? "P" + r.classPosition : "—"}
                    </span>
                    <span className="text-xs text-zinc-500">
                      Overall P{r.finishPosition}
                    </span>
                    <span className="font-display text-base font-semibold">{r.team.name}</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="text-zinc-400">{r.lapsCompleted} laps</span>
                    <span className="text-zinc-400">{r.totalIncidents} inc</span>
                    {r.finishStatus !== "CLASSIFIED" && (
                      <span className="rounded bg-red-900/40 px-2 py-0.5 text-red-200">
                        {r.finishStatus}
                      </span>
                    )}
                  </div>
                </div>
                {r.participations.length > 0 && (
                  <div className="mt-2 ml-1 grid grid-cols-1 gap-1 sm:grid-cols-2 md:grid-cols-3">
                    {r.participations.map((d) => (
                      <div key={d.id} className="flex items-center gap-2 text-xs text-zinc-400">
                        <span>{flagFor(d.registration.user.countryCode)}</span>
                        <span className="text-zinc-200">
                          {d.registration.user.firstName} {d.registration.user.lastName}
                        </span>
                        <span className="ml-auto text-zinc-500">
                          {d.lapsCompleted}L · {d.incidents}x
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </details>
      ))}
    </section>
  );
}

/**
 * Build a flat per-team summary row for the team-event tables. Aggregates
 * team data with per-driver lookups via participations → RaceResult.
 */
type TeamRowSummary = {
  teamId: string;
  teamName: string;
  classPosition: number | null;
  finishPosition: number;
  finishStatus: string;
  lapsCompleted: number;
  totalTimeMs: number | null;
  bestLapTimeMs: number | null;
  bestQualiMs: number | null;
  totalLapsLed: number;
  totalIncidents: number;
  racePts: number;
  bonusPts: number;
  penPts: number;
  totalPts: number;
};

interface ScoringFlags {
  participationPoints: number;
  participationMinDistancePct: number;
  racePointsMinDistancePct: number;
  driverFprEnabled: boolean;
  driverFprTiers: ReturnType<typeof readDriverFprTiers>;
  driverFprMinDistancePct: number;
}

function buildTeamRowSummary(
  tr: RoundTeamRow,
  raceResultByRegId: Map<
    string,
    { qualifyingTimeMs: number | null; bestLapTimeMs: number | null }
  >,
  fprByTeamAndClass: Map<string, number>,
  selectedClassId: string,
  pointsTable: Record<string, number>,
  scoring: ScoringFlags,
  classMaxLaps: number
): TeamRowSummary {
  let bestQualiMs: number | null = null;
  let bestLapTimeMs: number | null = tr.bestLapTimeMs ?? null;
  let totalLapsLed = 0;
  for (const p of tr.participations) {
    totalLapsLed += p.lapsLed;
    const rr = raceResultByRegId.get(p.registration.id);
    if (rr) {
      if (
        rr.qualifyingTimeMs != null &&
        (bestQualiMs == null || rr.qualifyingTimeMs < bestQualiMs)
      ) {
        bestQualiMs = rr.qualifyingTimeMs;
      }
      if (
        rr.bestLapTimeMs != null &&
        (bestLapTimeMs == null || rr.bestLapTimeMs < bestLapTimeMs)
      ) {
        bestLapTimeMs = rr.bestLapTimeMs;
      }
    }
  }
  // Mirror computeTeamClassStandings in src/lib/standings.ts:
  //   Race pts: rawPointsAwarded if set, else pointsTable[classPosition],
  //             gated by raceDistancePct >= racePointsMinDistancePct
  //   Participation: stored value, else participationPoints when raceDistancePct
  //                  >= participationMinDistancePct
  //   FPR:          driver-FPR tier when enabled AND raceDistancePct meets
  //                  driverFprMinDistancePct, indexed by totalIncidents
  //   DSQ teams forfeit race + participation + FPR for the round.
  //   Bonus Pts column = participation + FPR (+ any legacy FPRAward row)
  //
  // The distance check is CLASS-relative (lapsCompleted / class-leader laps)
  // so slower classes aren't penalised. In multi-class IEC, GT4 leader laps
  // are well below LMP2 leader laps; if we used the session-wide
  // raceDistancePct (which is overall-relative), every GT4 team would fail
  // the 90% gate.
  const classDistancePct =
    classMaxLaps > 0
      ? Math.min(100, Math.floor((tr.lapsCompleted / classMaxLaps) * 100))
      : tr.raceDistancePct ?? 0;
  const isDsq = tr.finishStatus === "DSQ";
  const meetsRaceDistance =
    !isDsq && classDistancePct >= scoring.racePointsMinDistancePct;
  const basePts =
    meetsRaceDistance && tr.classPosition != null
      ? pointsTable[String(tr.classPosition)] ?? 0
      : 0;
  const racePts = meetsRaceDistance
    ? tr.rawPointsAwarded > 0
      ? tr.rawPointsAwarded
      : basePts
    : 0;

  const participationStored = tr.participationPointsAwarded ?? 0;
  let participationPts = participationStored;
  if (
    !isDsq &&
    participationPts === 0 &&
    classDistancePct >= scoring.participationMinDistancePct
  ) {
    participationPts = scoring.participationPoints;
  }
  if (isDsq) participationPts = 0;

  let fprPts = 0;
  if (
    !isDsq &&
    scoring.driverFprEnabled &&
    classDistancePct >= scoring.driverFprMinDistancePct
  ) {
    fprPts = fprPointsForIncidents(
      tr.totalIncidents ?? 0,
      scoring.driverFprTiers
    );
  }
  // Plus any legacy FPRAward row stored on this round (rare on IEC but
  // kept for backwards compatibility). Suppress for DSQ.
  const legacyFpr = isDsq
    ? 0
    : fprByTeamAndClass.get(`${tr.teamId}::${selectedClassId}`) ?? 0;

  const bonusPts = participationPts + fprPts + legacyFpr;
  const penPts = tr.manualPenaltyPoints + (tr.stewardPenaltyPoints ?? 0);
  // Total = Race + Bonus (penalty is shown separately).
  const totalPts = racePts + bonusPts;
  return {
    teamId: tr.teamId,
    teamName: tr.team.name,
    classPosition: tr.classPosition,
    finishPosition: tr.finishPosition,
    finishStatus: tr.finishStatus,
    lapsCompleted: tr.lapsCompleted,
    totalTimeMs: tr.totalTimeMs,
    bestLapTimeMs,
    bestQualiMs,
    totalLapsLed,
    totalIncidents: tr.totalIncidents ?? 0,
    racePts,
    bonusPts,
    penPts,
    totalPts,
  };
}

function formatGapMs(gapMs: number | null): string {
  if (gapMs == null) return "—";
  if (gapMs === 0) return "—";
  return "+" + formatMsToTime(gapMs);
}

// Header cells reused by both race and quali tables.
function TeamTableHead() {
  return (
    <thead className="bg-zinc-900 text-left text-zinc-400">
      <tr>
        <th className="px-3 py-2">Pos.</th>
        <th className="px-3 py-2 driver-col">Team</th>
        <th className="px-3 py-2 text-right">Qualy Lap</th>
        <th className="px-3 py-2 text-right">Fastest Lap</th>
        <th className="px-3 py-2 text-right">Avg. Lap</th>
        <th className="px-3 py-2 text-right">Interval</th>
        <th className="px-3 py-2 text-right">Laps Lead</th>
        <th className="px-3 py-2 text-right">Laps Compl.</th>
        <th className="px-3 py-2 text-right">Inc.</th>
        <th className="px-3 py-2 text-right">Race Pts.</th>
        <th className="px-3 py-2 text-right">Bonus Pts.</th>
        <th className="px-3 py-2 text-right">Pen.</th>
        <th className="px-3 py-2 text-right">Total</th>
      </tr>
    </thead>
  );
}

function TeamRowCells({
  s,
  pos,
  leader,
  intervalKind, // "race" => gap to leader by laps/time; "quali" => gap to pole quali time
}: {
  s: TeamRowSummary;
  pos: number;
  leader: TeamRowSummary;
  intervalKind: "race" | "quali";
}) {
  // Avg lap from totalTimeMs / lapsCompleted
  const avgLapMs =
    s.totalTimeMs != null && s.lapsCompleted > 0
      ? Math.round(s.totalTimeMs / s.lapsCompleted)
      : null;

  // Race interval: if same lap count, time delta; otherwise laps behind.
  // Quali interval: gap in best quali time.
  let intervalCell: string;
  if (intervalKind === "quali") {
    intervalCell =
      s.bestQualiMs != null && leader.bestQualiMs != null
        ? s === leader
          ? "—"
          : "+" + formatMsToTime(s.bestQualiMs - leader.bestQualiMs)
        : "—";
  } else {
    if (s === leader) intervalCell = "—";
    else if (s.lapsCompleted < leader.lapsCompleted) {
      intervalCell = `+${leader.lapsCompleted - s.lapsCompleted} Lap${leader.lapsCompleted - s.lapsCompleted === 1 ? "" : "s"}`;
    } else if (
      s.totalTimeMs != null &&
      leader.totalTimeMs != null
    ) {
      intervalCell = "+" + formatMsToTime(s.totalTimeMs - leader.totalTimeMs);
    } else {
      intervalCell = "—";
    }
  }

  return (
    <>
      <td className="px-3 py-2 font-medium tabular-nums">{pos}.</td>
      <td className="px-3 py-2 font-medium driver-col">
        {s.teamName}
        {s.finishStatus !== "CLASSIFIED" && (
          <span className="ml-2 rounded bg-red-900/40 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-red-200">
            {s.finishStatus}
          </span>
        )}
      </td>
      <td className="px-3 py-2 text-right text-zinc-300 tabular-nums">
        {formatMsToTime(s.bestQualiMs) || "—"}
      </td>
      <td className="px-3 py-2 text-right text-zinc-300 tabular-nums">
        {formatMsToTime(s.bestLapTimeMs) || "—"}
      </td>
      <td className="px-3 py-2 text-right text-zinc-300 tabular-nums">
        {formatMsToTime(avgLapMs) || "—"}
      </td>
      <td className="px-3 py-2 text-right text-zinc-400 tabular-nums">
        {intervalCell}
      </td>
      <td className="px-3 py-2 text-right text-zinc-400 tabular-nums">
        {s.totalLapsLed}
      </td>
      <td className="px-3 py-2 text-right text-zinc-400 tabular-nums">
        {s.lapsCompleted}
      </td>
      <td className="px-3 py-2 text-right text-zinc-400 tabular-nums">
        {s.totalIncidents}
      </td>
      <td className="px-3 py-2 text-right text-zinc-200 tabular-nums">
        {s.racePts}
      </td>
      <td className="px-3 py-2 text-right text-zinc-400 tabular-nums">
        {s.bonusPts || ""}
      </td>
      <td className="px-3 py-2 text-right text-red-400 tabular-nums">
        {s.penPts > 0 ? `−${s.penPts} pts.` : ""}
      </td>
      <td className="px-3 py-2 text-right font-semibold text-orange-400 tabular-nums">
        {s.totalPts}
      </td>
    </>
  );
}

/**
 * Race results table for a single class: one row per team, sorted by
 * classPosition (DNFs/DSQ last by finishPosition).
 */
function RoundTeamRaceTable({
  teamResults,
  raceResultByRegId,
  fprByTeamAndClass,
  selectedClassId,
  pointsTable,
  scoring,
}: {
  teamResults: RoundTeamRow[];
  raceResultByRegId: Map<
    string,
    { qualifyingTimeMs: number | null; bestLapTimeMs: number | null }
  >;
  fprByTeamAndClass: Map<string, number>;
  selectedClassId: string;
  pointsTable: Record<string, number>;
  scoring: ScoringFlags;
}) {
  if (teamResults.length === 0) {
    return (
      <p className="rounded border border-zinc-800 bg-zinc-900 p-4 text-sm text-zinc-400">
        No team results for this class.
      </p>
    );
  }
  // Class-relative distance: 100% means the team finished at the class
  // leader's lap count, regardless of how slow the class is overall.
  const classMaxLaps = teamResults.reduce(
    (m, tr) => Math.max(m, tr.lapsCompleted ?? 0),
    0
  );
  const summaries = teamResults.map((tr) =>
    buildTeamRowSummary(tr, raceResultByRegId, fprByTeamAndClass, selectedClassId, pointsTable, scoring, classMaxLaps)
  );
  const sorted = [...summaries].sort((a, b) => {
    // Classified first by classPosition, then DNF/DSQ by finishPosition
    const aClassPos = a.classPosition ?? 9999;
    const bClassPos = b.classPosition ?? 9999;
    return aClassPos - bClassPos || a.finishPosition - b.finishPosition;
  });
  const leader = sorted[0];
  return (
    <div className="overflow-x-auto rounded border border-zinc-800">
      <table className="min-w-full text-sm freeze-driver-col">
        <TeamTableHead />
        <tbody>
          {sorted.map((s, i) => (
            <tr
              key={s.teamId}
              className="border-t border-zinc-800 hover:bg-zinc-900"
            >
              <TeamRowCells s={s} pos={i + 1} leader={leader} intervalKind="race" />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Qualifying table for a single class: only quali-relevant columns
 * (Pos, Team, Qualy Lap, Interval). Race-session columns are intentionally
 * omitted — qualifying doesn't generate race points, bonus points, or
 * penalties.
 */
function RoundTeamQualiTable({
  teamResults,
  raceResultByRegId,
  fprByTeamAndClass,
  selectedClassId,
  pointsTable,
  scoring,
}: {
  teamResults: RoundTeamRow[];
  raceResultByRegId: Map<
    string,
    { qualifyingTimeMs: number | null; bestLapTimeMs: number | null }
  >;
  fprByTeamAndClass: Map<string, number>;
  selectedClassId: string;
  pointsTable: Record<string, number>;
  scoring: ScoringFlags;
}) {
  if (teamResults.length === 0) {
    return (
      <p className="rounded border border-zinc-800 bg-zinc-900 p-4 text-sm text-zinc-400">
        No qualifying data available for this class.
      </p>
    );
  }
  // We still reuse buildTeamRowSummary to harvest bestQualiMs and teamName
  // per team — race-side fields it produces are simply not rendered here.
  const classMaxLaps = teamResults.reduce(
    (m, tr) => Math.max(m, tr.lapsCompleted ?? 0),
    0
  );
  const summaries = teamResults.map((tr) =>
    buildTeamRowSummary(tr, raceResultByRegId, fprByTeamAndClass, selectedClassId, pointsTable, scoring, classMaxLaps)
  );
  const sorted = [...summaries].sort((a, b) => {
    const at = a.bestQualiMs ?? Number.POSITIVE_INFINITY;
    const bt = b.bestQualiMs ?? Number.POSITIVE_INFINITY;
    if (at !== bt) return at - bt;
    return (a.classPosition ?? 9999) - (b.classPosition ?? 9999);
  });
  const anyQuali = sorted.some((s) => s.bestQualiMs != null);
  if (!anyQuali) {
    return (
      <p className="rounded border border-zinc-800 bg-zinc-900 p-4 text-sm text-zinc-400">
        No qualifying times recorded for this class — the import may have come from a results-only source, or the qualifying session was not captured.
      </p>
    );
  }
  const pole = sorted[0]?.bestQualiMs ?? null;

  return (
    <div className="overflow-x-auto rounded border border-zinc-800">
      <table className="min-w-full text-sm freeze-driver-col">
        <thead className="bg-zinc-900 text-left text-zinc-400">
          <tr>
            <th className="px-3 py-2">Pos.</th>
            <th className="px-3 py-2 driver-col">Team</th>
            <th className="px-3 py-2 text-right">Qualy Lap</th>
            <th className="px-3 py-2 text-right">Interval</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((s, i) => {
            const gapToPole =
              pole != null && s.bestQualiMs != null
                ? s.bestQualiMs - pole
                : null;
            return (
              <tr
                key={s.teamId}
                className="border-t border-zinc-800 hover:bg-zinc-900"
              >
                <td className="px-3 py-2 font-medium tabular-nums">
                  {s.bestQualiMs != null ? `${i + 1}.` : "—"}
                </td>
                <td className="px-3 py-2 font-medium driver-col">{s.teamName}</td>
                <td className="px-3 py-2 text-right text-zinc-300 tabular-nums">
                  {formatMsToTime(s.bestQualiMs) || "—"}
                </td>
                <td className="px-3 py-2 text-right text-zinc-400 tabular-nums">
                  {gapToPole == null
                    ? "—"
                    : gapToPole === 0
                      ? "pole"
                      : "+" + formatMsToTime(gapToPole)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// formatGapMs is reserved for future per-cell gap formatting helpers.
void formatGapMs;
