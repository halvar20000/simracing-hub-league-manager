/**
 * Data for "Mein CAS" (/me) — the app start screen of a signed-in driver:
 * CAS Rating + rank, next races with RSVP, running championships, last
 * result, open to-dos and a live-stream banner. Pure reads, nothing stored.
 *
 * Round.startsAt is a naive Berlin wall clock (match-stream.ts): every
 * "is it over / how long until" check runs on the real instant.
 */
import type { PrismaClient, RsvpStatus, RsvpMode } from "@prisma/client";
import { getCasRatingCached } from "@/lib/cas-rating-data";
import { CR_START, round1, type CrRaceEntry } from "@/lib/cas-rating";
import { computeDriverStandings, computeTeamClassStandings, type DriverStanding } from "@/lib/standings";
import { notIrlmArchive } from "@/lib/irlm-archive";
import { reinterpretLocalAsZone, LEAGUE_TIME_ZONE } from "@/lib/match-stream";
import { isRsvpClosed } from "@/lib/rsvp-window";
import { protestWindowState } from "@/lib/protest-window";
import { resolveStreamTwitchUrl } from "@/lib/stream-twitch-url";
import { STREAM_LEAGUES } from "@/lib/stream-calendar";
import { getWaitlist } from "@/lib/waitlist";

const DEFAULT_RACE_MIN = 120;
const LIVE_STATUSES = ["OPEN_REGISTRATION", "ACTIVE", "PAUSED"] as const;
const instant = (d: Date) => reinterpretLocalAsZone(d, LEAGUE_TIME_ZONE);
const roundHref = (slug: string, seasonId: string, roundId: string) =>
  `/leagues/${slug}/seasons/${seasonId}/rounds/${roundId}`;

export type MyCr = {
  rating: number;
  delta: number | null;
  performance: number;
  attendance: number;
  races: number;
  place: number | null;
  rankedCount: number;
  live: boolean;
};

export type MyRace = {
  roundId: string;
  href: string;
  leagueName: string;
  leagueLogoUrl: string | null;
  seasonName: string;
  roundNumber: number;
  roundName: string;
  track: string;
  trackConfig: string | null;
  startIso: string;
  endIso: string;
  car: string | null;
  startNumber: string | null;
  teamName: string | null;
  rsvp: {
    mode: RsvpMode;
    status: RsvpStatus | null;
    closed: boolean;
    /** Only when the league runs RSVPs at all (a Discord RSVP channel). */
    enabled: boolean;
  };
  stream: { url: string; atIso: string } | null;
};

export type MyChampionship = {
  seasonId: string;
  href: string;
  leagueName: string;
  seasonName: string;
  position: number | null;
  of: number;
  points: number | null;
  gapAhead: number | null;
  classLabel: string | null;
  classPosition: number | null;
  isTeam: boolean;
  teamName: string | null;
  hasResults: boolean;
};

export type MyLastResult = {
  href: string;
  label: string;
  dateIso: string;
  status: CrRaceEntry["status"];
  position: number;
  fieldSize: number;
  incidents: number;
  laps: number;
  crPoints: number;
};

export type MyTodo =
  | { kind: "report"; href: string; round: string; minutesLeft: number | null }
  | { kind: "invite"; href: string; league: string }
  | { kind: "pending"; href: string; season: string }
  | { kind: "rsvp"; href: string; round: string }
  | { kind: "waitlist"; href: string; season: string; place: number };

export type MyLive = { label: string; url: string } | null;

export type MyCas = {
  name: string;
  image: string | null;
  cr: MyCr;
  races: MyRace[];
  championships: MyChampionship[];
  lastResult: MyLastResult | null;
  todos: MyTodo[];
  live: MyLive;
};

function sortByCombined(a: DriverStanding, b: DriverStanding) {
  return (
    Number(b.roundsCompleted > 0) - Number(a.roundsCompleted > 0) ||
    b.combinedTotal - a.combinedTotal ||
    a.totalIncidents - b.totalIncidents ||
    b.rawPoints - a.rawPoints ||
    (a.driverLastName ?? "").localeCompare(b.driverLastName ?? "")
  );
}

/** Rank among everyone the ranking page lists as rated (ties share a place). */
export function crOf(engine: Awaited<ReturnType<typeof getCasRatingCached>>["engine"], userId: string, now: Date): MyCr & { _rated: boolean } {
  const rated = (id: string) => {
    const r = engine.rate(id, now);
    return {
      rating: round1(r.rating),
      rated: r.attendanceRaces > 0 || r.raceCount > 0 || r.adjustments.length > 0 || round1(r.rating) !== CR_START,
    };
  };
  const mine = engine.rate(userId, now);
  const me = rated(userId);
  let higher = 0;
  let count = 0;
  for (const id of engine.userIds) {
    const o = rated(id);
    if (!o.rated) continue;
    count++;
    if (o.rating > me.rating) higher++;
  }
  return {
    rating: mine.rating,
    delta: mine.raceCount > 0 ? engine.deltaSinceLastRace(userId, now) : null,
    performance: mine.performance,
    attendance: mine.attendance,
    races: mine.raceCount,
    place: me.rated ? higher + 1 : null,
    rankedCount: count,
    live: true,
    _rated: me.rated,
  };
}

export async function loadMyCas(prisma: PrismaClient, userId: string, now = new Date()): Promise<MyCas> {
  const [user, cr, regs] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, firstName: true, lastName: true, image: true },
    }),
    getCasRatingCached(prisma),
    prisma.registration.findMany({
      where: {
        userId,
        ...notIrlmArchive,
        season: { isArchived: false, status: { in: [...LIVE_STATUSES] } },
      },
      select: {
        id: true,
        status: true,
        excludedAt: true,
        retiredAt: true,
        waitlistedAt: true,
        isTeamManager: true,
        startNumber: true,
        iracingInvitationSent: true,
        iracingInvitationAccepted: true,
        car: { select: { name: true } },
        carClass: { select: { name: true } },
        team: { select: { id: true, name: true } },
        season: {
          select: {
            id: true,
            name: true,
            status: true,
            teamRegistration: true,
            proAmEnabled: true,
            league: {
              select: {
                slug: true,
                name: true,
                logoUrl: true,
                twitchUrl: true,
                rsvpMode: true,
                rsvpCloseBeforeHours: true,
                discordRsvpChannelId: true,
              },
            },
          },
        },
      },
    }),
  ]);

  const name = [user?.firstName].filter(Boolean).join(" ") || user?.name || "Driver";
  const { _rated, ...myCr } = crOf(cr.engine, userId, now);
  void _rated;
  myCr.live = !!cr.config.live;

  const active = regs.filter((r) => r.status === "APPROVED" && !r.excludedAt && !r.retiredAt);
  const driving = active.filter((r) => !r.isTeamManager);
  const regBySeason = new Map(active.map((r) => [r.season.id, r]));

  // ---- next races ---------------------------------------------------------
  const rounds = driving.length
    ? await prisma.round.findMany({
        where: {
          seasonId: { in: driving.map((r) => r.season.id) },
          status: { in: ["UPCOMING", "IN_PROGRESS"] },
          startsAt: { gte: new Date(now.getTime() - 2 * 24 * 3600 * 1000) },
        },
        orderBy: { startsAt: "asc" },
        take: 12,
        select: {
          id: true,
          seasonId: true,
          roundNumber: true,
          name: true,
          track: true,
          trackConfig: true,
          startsAt: true,
          status: true,
          raceLengthMinutes: true,
          rsvpNotifiedAt: true,
          streamAnnouncement: { select: { streamAt: true, twitchUrl: true } },
        },
      })
    : [];
  const upcoming = rounds
    .map((r) => {
      const start = instant(r.startsAt);
      const end = new Date(start.getTime() + (r.raceLengthMinutes ?? DEFAULT_RACE_MIN) * 60_000);
      return { r, start, end };
    })
    .filter((x) => x.end > now)
    .slice(0, 4);

  const rsvpRows = upcoming.length
    ? await prisma.roundRsvp.findMany({
        where: {
          roundId: { in: upcoming.map((x) => x.r.id) },
          registrationId: { in: driving.map((r) => r.id) },
        },
        select: { roundId: true, status: true },
      })
    : [];
  const rsvpOf = new Map(rsvpRows.map((x) => [x.roundId, x.status]));
  const streamLeagues = new Set<string>(STREAM_LEAGUES.map((l) => l.slug));

  const races: MyRace[] = await Promise.all(
    upcoming.map(async ({ r, start, end }) => {
      const reg = regBySeason.get(r.seasonId)!;
      const league = reg.season.league;
      let stream: MyRace["stream"] = null;
      if (r.streamAnnouncement || streamLeagues.has(league.slug)) {
        const url = await resolveStreamTwitchUrl(
          { id: r.id, seasonId: r.seasonId, roundNumber: r.roundNumber, name: r.name, startsAt: r.startsAt, season: { league } },
          r.streamAnnouncement?.twitchUrl
        );
        if (url)
          stream = {
            url,
            atIso: instant(r.streamAnnouncement?.streamAt ?? r.startsAt).toISOString(),
          };
      }
      return {
        roundId: r.id,
        href: roundHref(league.slug, r.seasonId, r.id),
        leagueName: league.name,
        leagueLogoUrl: league.logoUrl,
        seasonName: reg.season.name,
        roundNumber: r.roundNumber,
        roundName: r.name,
        track: r.track,
        trackConfig: r.trackConfig,
        startIso: start.toISOString(),
        endIso: end.toISOString(),
        car: reg.season.teamRegistration ? reg.carClass?.name ?? null : reg.car?.name ?? null,
        startNumber: reg.startNumber,
        teamName: reg.team?.name ?? null,
        rsvp: {
          mode: league.rsvpMode,
          status: rsvpOf.get(r.id) ?? null,
          closed: isRsvpClosed({ startsAt: r.startsAt, status: r.status, rsvpCloseBeforeHours: league.rsvpCloseBeforeHours }, now),
          enabled: !!league.discordRsvpChannelId,
        },
        stream,
      };
    })
  );

  // ---- championships ------------------------------------------------------
  const championships: MyChampionship[] = (
    await Promise.all(
      driving.map(async (reg): Promise<MyChampionship | null> => {
        const s = reg.season;
        const href = `/leagues/${s.league.slug}/seasons/${s.id}/standings`;
        const base = {
          seasonId: s.id,
          href,
          leagueName: s.league.name,
          seasonName: s.name,
          isTeam: s.teamRegistration,
          teamName: reg.team?.name ?? null,
        };
        try {
          if (s.teamRegistration) {
            const groups = await computeTeamClassStandings(prisma, s.id);
            for (const g of groups) {
              const i = g.teams.findIndex((t) => t.teamId === reg.team?.id);
              if (i < 0) continue;
              const t = g.teams[i];
              return {
                ...base,
                position: i + 1,
                of: g.teams.length,
                points: t.totalPoints,
                gapAhead: i > 0 ? g.teams[i - 1].totalPoints - t.totalPoints : null,
                classLabel: g.carClassShortCode || g.carClassName,
                classPosition: null,
                hasResults: t.roundsCompleted > 0,
              };
            }
            return { ...base, position: null, of: 0, points: null, gapAhead: null, classLabel: null, classPosition: null, hasResults: false };
          }
          const all = (await computeDriverStandings(prisma, s.id))
            .filter((d) => !d.excludedAt && !d.retiredAt)
            .sort(sortByCombined);
          const i = all.findIndex((d) => d.registrationId === reg.id);
          const me = i >= 0 ? all[i] : null;
          const hasResults = !!me && me.roundsCompleted > 0;
          let classPosition: number | null = null;
          if (s.proAmEnabled && me?.proAmClass) {
            const cls = all
              .filter((d) => d.proAmClass === me.proAmClass)
              .sort((a, b) => b.classTotal - a.classTotal || a.totalIncidents - b.totalIncidents);
            classPosition = cls.findIndex((d) => d.registrationId === reg.id) + 1 || null;
          }
          return {
            ...base,
            position: hasResults ? i + 1 : null,
            of: all.filter((d) => d.roundsCompleted > 0).length,
            points: me ? me.combinedTotal : null,
            gapAhead: hasResults && i > 0 ? all[i - 1].combinedTotal - me!.combinedTotal : null,
            classLabel: s.proAmEnabled && me?.proAmClass ? (me.proAmClass === "PRO" ? "Pro" : "Am") : null,
            classPosition,
            hasResults,
          };
        } catch {
          return null;
        }
      })
    )
  ).filter((c): c is MyChampionship => c != null);
  // Seasons with results first, then by league name.
  championships.sort((a, b) => Number(b.hasResults) - Number(a.hasResults) || a.leagueName.localeCompare(b.leagueName));

  // ---- last result (from the CR engine: every counting race, IEC included) --
  const mine = cr.engine.racesOf(userId, now);
  const last = mine.length ? [...mine].sort((a, b) => b.race.at.getTime() - a.race.at.getTime())[0] : null;
  let lastResult: MyLastResult | null = null;
  if (last) {
    const round = await prisma.round.findUnique({
      where: { id: last.race.roundId },
      select: { seasonId: true, track: true, season: { select: { league: { select: { slug: true } } } } },
    });
    if (round)
      lastResult = {
        href: roundHref(round.season.league.slug, round.seasonId, last.race.roundId),
        label: `${last.race.leagueName} · R${last.race.roundNumber}${last.race.raceCount > 1 ? ` (${last.race.raceNumber})` : ""} · ${round.track}`,
        dateIso: last.race.at.toISOString(),
        status: last.status,
        position: last.position,
        fieldSize: last.fieldSize,
        incidents: last.incidents,
        laps: last.laps,
        crPoints: last.total,
      };
  }

  // ---- to-dos ---------------------------------------------------------------
  const todos: MyTodo[] = [];
  for (const r of regs) {
    const s = r.season;
    const seasonLabel = `${s.league.name} – ${s.name}`;
    if (r.status === "PENDING")
      todos.push({ kind: "pending", href: "/registrations", season: seasonLabel });
    if (
      r.status === "APPROVED" &&
      !r.isTeamManager &&
      !r.excludedAt &&
      !r.retiredAt &&
      r.iracingInvitationSent === "YES" &&
      r.iracingInvitationAccepted !== "YES"
    )
      todos.push({ kind: "invite", href: "https://members-ng.iracing.com/web/racing/leagues", league: s.league.name });
    if (r.status === "APPROVED" && r.waitlistedAt) {
      const list = await getWaitlist(s.id);
      const p = list.find((w) => w.registrationId === r.id)?.position;
      if (p) todos.push({ kind: "waitlist", href: `/leagues/${s.league.slug}/seasons/${s.id}/roster`, season: seasonLabel, place: p });
    }
  }
  for (const race of races) {
    if (race.rsvp.enabled && race.rsvp.mode === "FULL" && !race.rsvp.closed && race.rsvp.status == null) {
      const posted = rounds.find((r) => r.id === race.roundId)?.rsvpNotifiedAt;
      if (posted) todos.push({ kind: "rsvp", href: race.href, round: `${race.leagueName} R${race.roundNumber}` });
    }
  }
  // Report windows of races I drove in the last 7 days.
  if (driving.length) {
    const since = new Date(now.getTime() - 8 * 24 * 3600 * 1000);
    const recent = await prisma.round.findMany({
      where: {
        startsAt: { gte: since },
        status: { in: ["IN_PROGRESS", "COMPLETED"] },
        OR: [
          { raceResults: { some: { registrationId: { in: driving.map((r) => r.id) } } } },
          { teamResults: { some: { participations: { some: { registrationId: { in: driving.map((r) => r.id) } } } } } },
        ],
      },
      select: {
        id: true,
        seasonId: true,
        roundNumber: true,
        startsAt: true,
        season: {
          select: {
            league: { select: { slug: true, name: true } },
            scoringSystem: { select: { protestCooldownHours: true, protestWindowHours: true } },
          },
        },
      },
    });
    for (const r of recent) {
      const ss = r.season.scoringSystem;
      if (ss.protestCooldownHours == null && ss.protestWindowHours == null) continue;
      const w = protestWindowState({
        raceStartsAt: instant(r.startsAt),
        protestCooldownHours: ss.protestCooldownHours,
        protestWindowHours: ss.protestWindowHours,
        now,
      });
      if (w.status !== "OPEN") continue;
      todos.push({
        kind: "report",
        href: `${roundHref(r.season.league.slug, r.seasonId, r.id)}/report`,
        round: `${r.season.league.name} R${r.roundNumber}`,
        minutesLeft: w.minutesRemaining,
      });
    }
  }

  // ---- live banner: a CAS stream within its usual run time ----------------
  let live: MyLive = null;
  {
    const candidates = await prisma.round.findMany({
      where: {
        startsAt: { gte: new Date(now.getTime() - 30 * 3600 * 1000), lte: new Date(now.getTime() + 26 * 3600 * 1000) },
        season: { isArchived: false, status: { in: ["ACTIVE", "OPEN_REGISTRATION"] } },
        OR: [{ streamAnnouncement: { isNot: null } }, { season: { league: { slug: { in: [...streamLeagues] } } } }],
      },
      select: {
        id: true,
        seasonId: true,
        roundNumber: true,
        name: true,
        track: true,
        startsAt: true,
        raceLengthMinutes: true,
        streamAnnouncement: { select: { streamAt: true, twitchUrl: true } },
        season: { select: { league: { select: { slug: true, name: true, twitchUrl: true } } } },
      },
    });
    for (const r of candidates) {
      const streamStart = instant(r.streamAnnouncement?.streamAt ?? r.startsAt);
      const raceEnd = new Date(instant(r.startsAt).getTime() + (r.raceLengthMinutes ?? DEFAULT_RACE_MIN) * 60_000);
      if (now < streamStart || now >= new Date(raceEnd.getTime() + 30 * 60_000)) continue;
      const url = await resolveStreamTwitchUrl(r, r.streamAnnouncement?.twitchUrl);
      if (!url) continue;
      live = { label: `${r.season.league.name} R${r.roundNumber} · ${r.track}`, url };
      break;
    }
  }

  return { name, image: user?.image ?? null, cr: myCr, races, championships, lastResult, todos, live };
}
