"use server";

import { normTeamName, pickClsTeam, reserveNamedTeams } from "@/lib/team-match";
import { teamIdsOf, isInTeam, classInTeam } from "@/lib/team-members";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { put, del } from "@vercel/blob";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-helpers";
import { isResultsOnlyLeague } from "@/lib/special-events";
import { recomputeRoundScoring } from "@/lib/scoring";
import {
  parseIracingEventJson,
  IracingJsonParseError,
  type ParsedEvent,
} from "@/lib/iracing-json";

// CAR-MATCH ENFORCEMENT — leagues where a driver MUST race the exact car they
// registered. If the car driven in the imported JSON differs from the
// registered car, the result is disqualified (finishStatus = DSQ). Compared by
// iRacing car_id (registered car's iracingCarId vs the driven car_id), NOT by
// internal Car-row id — the latter produced false DSQs when iRacing renamed a
// car and resolveCarId minted a fresh row for the same physical car. Only flags
// when the registered car has a known iRacing id that differs from the driven
// one. See CLAUDE.md "Wrong-car DSQ".
const CAR_ENFORCED_LEAGUE_SLUGS = new Set(["cas-iec", "cas-gt3-wct"]);

// BLOB ARCHIVE — where the raw imported eventresult JSON is stored on Vercel
// Blob, keyed by league/season/round so a re-import overwrites cleanly.
function blobBase(slug: string, seasonId: string, roundNumber: number): string {
  return `imported-results/${slug}/${seasonId}/${roundNumber}`;
}

// CAR LOOKUP — resolve a season's Car for an iRacing car_id.
// Auto-creates a season-wide Car (carClassId NULL) when nothing matches.

async function resolveCarId(
  seasonId: string,
  iracingCarId: number,
  carName: string,
  carClassShortName: string | null
): Promise<string | null> {
  if (!iracingCarId || !Number.isFinite(iracingCarId)) return null;

  // 1. Exact match by (seasonId, iracingCarId).
  const existing = await prisma.car.findFirst({
    where: { seasonId, iracingCarId },
    select: { id: true },
  });
  if (existing) return existing.id;

  // 2. Match by name within this season — covers cars pre-created via the
  //    "Copy from previous season" button (which doesn't carry iracingCarId).
  //    Backfill the iRacing id so future imports go through path (1).
  if (carName) {
    const byName = await prisma.car.findFirst({
      where: { seasonId, name: carName },
      select: { id: true, iracingCarId: true },
    });
    if (byName) {
      if (byName.iracingCarId !== iracingCarId) {
        try {
          await prisma.car.update({
            where: { id: byName.id },
            data: { iracingCarId },
          });
        } catch {
          /* ignore — another row may already have this iRacing id */
        }
      }
      return byName.id;
    }
  }

  // Default new cars created by the importer to season-wide (carClassId
  // NULL) so they're selectable from every driver class. Admins can later
  // pin them to a specific class via Manage Cars if they need to.
  const created = await prisma.car.create({
    data: {
      seasonId,
      carClassId: null,
      name: carName || `iRacing #${iracingCarId}`,
      iracingCarId,
    },
  });
  return created.id;
}


interface UnmatchedDriver {
  custId: number;
  displayName: string;
}

interface DqDriver {
  displayName: string;
  drovenCar: string;
  registeredCar: string;
}

function buildSummaryQuery(
  imported: number,
  races: number,
  unmatched: UnmatchedDriver[],
  dq: DqDriver[],
  teams: number,
  unmatchedTeams: string[]
): string {
  const params = new URLSearchParams({
    imported: String(imported),
    races: String(races),
    unmatchedCount: String(unmatched.length),
    dqCount: String(dq.length),
    teams: String(teams),
  });
  // Team entries in the JSON that could not be tied to a CLS team.
  if (unmatchedTeams.length > 0) {
    params.set(
      "noTeam",
      unmatchedTeams
        .slice(0, 12)
        .map((n) => n.replace(/[|~]/g, " "))
        .join("|")
    );
  }
  // Pack the first 12 unmatched as "custId:name|custId:name" to keep URL short.
  if (unmatched.length > 0) {
    const list = unmatched
      .slice(0, 12)
      .map((u) => `${u.custId}:${u.displayName.replace(/[|:]/g, " ")}`)
      .join("|");
    params.set("unmatched", list);
  }
  // Pack the first 12 DQs as "name~drove~registered|..." (~ separates fields,
  // | separates rows). Strip the separators from the values first.
  if (dq.length > 0) {
    const clean = (s: string) => s.replace(/[|~]/g, " ");
    const list = dq
      .slice(0, 12)
      .map((d) => `${clean(d.displayName)}~${clean(d.drovenCar)}~${clean(d.registeredCar)}`)
      .join("|");
    params.set("dq", list);
  }
  return params.toString();
}

/**
 * Results-only leagues (special-events.ts): nobody registers beforehand, so
 * every driver in the result is registered here (APPROVED). The CLS user is
 * found by iRacing id, else by an unambiguous name match among users without
 * an iRacing id (that id is then stored on them), else a new user is made from
 * the iRacing name - linked on the driver's first Discord login like a
 * pre-registered driver. Returns how many registrations / users were created.
 */
async function autoRegisterResultDrivers(
  seasonId: string,
  drivers: { custId: number; displayName: string }[],
  adminUserId: string | null
): Promise<{ registered: number; newUsers: number }> {
  let registered = 0;
  let newUsers = 0;
  const seen = new Set<number>();
  for (const d of drivers) {
    if (seen.has(d.custId)) continue;
    seen.add(d.custId);
    const cust = String(d.custId);
    const name = d.displayName.trim() || `iRacing ${cust}`;
    let user = await prisma.user.findFirst({ where: { iracingMemberId: cust }, select: { id: true } });
    if (!user) {
      const parts = name.split(/\s+/);
      const first = parts[0];
      const last = parts.slice(1).join(" ");
      const candidates = await prisma.user.findMany({
        where: {
          iracingMemberId: null,
          OR: [
            { name: { equals: name, mode: "insensitive" } },
            ...(last
              ? [{ firstName: { equals: first, mode: "insensitive" as const }, lastName: { equals: last, mode: "insensitive" as const } }]
              : []),
          ],
        },
        select: { id: true },
        take: 2,
      });
      if (candidates.length === 1) {
        user = candidates[0];
        await prisma.user.update({ where: { id: user.id }, data: { iracingMemberId: cust } });
      } else {
        const parts2 = name.split(/\s+/);
        user = await prisma.user.create({
          data: {
            name,
            firstName: parts2[0],
            lastName: parts2.slice(1).join(" ") || null,
            iracingMemberId: cust,
          },
          select: { id: true },
        });
        newUsers++;
      }
    }
    const existing = await prisma.registration.findUnique({
      where: { seasonId_userId: { seasonId, userId: user.id } },
      select: { id: true, status: true },
    });
    if (!existing) {
      await prisma.registration.create({
        data: {
          seasonId,
          userId: user.id,
          status: "APPROVED",
          approvedAt: new Date(),
          approvedById: adminUserId,
          notes: "Registered automatically from the race result.",
        },
      });
      registered++;
    } else if (existing.status !== "APPROVED") {
      await prisma.registration.update({
        where: { id: existing.id },
        data: { status: "APPROVED", approvedAt: new Date(), approvedById: adminUserId },
      });
      registered++;
    }
  }
  return { registered, newUsers };
}

export async function importIracingJson(
  leagueSlug: string,
  seasonId: string,
  roundId: string,
  formData: FormData
): Promise<void> {
  const admin = await requireAdmin();

  const file = formData.get("jsonFile");
  if (!(file instanceof File) || file.size === 0) {
    redirect(
      `/admin/leagues/${leagueSlug}/seasons/${seasonId}/rounds/${roundId}/import-json?error=No+file+selected`
    );
  }

  const text = await (file as File).text();

  let parsed: ParsedEvent;
  try {
    parsed = parseIracingEventJson(JSON.parse(text));
  } catch (e) {
    const msg =
      e instanceof IracingJsonParseError
        ? e.message
        : e instanceof SyntaxError
          ? "File is not valid JSON"
          : "Could not parse iRacing JSON";
    redirect(
      `/admin/leagues/${leagueSlug}/seasons/${seasonId}/rounds/${roundId}/import-json?error=${encodeURIComponent(
        msg
      )}`
    );
  }

  await runImport(leagueSlug, seasonId, roundId, admin, parsed, text);
}

/**
 * "Aus Race-Log übernehmen": the same import, with the result built from the
 * Race Logger logs attached to the round (see race-log-import.ts). Nothing is
 * archived as eventresult.json (there is none) - an older archive is unlinked
 * because it no longer matches the saved result.
 */
export async function importFromRaceLogs(
  leagueSlug: string,
  seasonId: string,
  roundId: string
): Promise<void> {
  const admin = await requireAdmin();
  const back = `/admin/leagues/${leagueSlug}/seasons/${seasonId}/rounds/${roundId}/import-json`;
  const { loadRaceLogImport } = await import("@/lib/race-log-import");
  const prep = await loadRaceLogImport(roundId, seasonId);
  if (prep.blocking || !prep.event) {
    redirect(`${back}?error=${encodeURIComponent(prep.blocking ?? "No result in the race logs")}`);
  }
  await runImport(leagueSlug, seasonId, roundId, admin, prep.event as ParsedEvent, null);
}

async function runImport(
  leagueSlug: string,
  seasonId: string,
  roundId: string,
  admin: Awaited<ReturnType<typeof requireAdmin>>,
  parsed: ParsedEvent,
  text: string | null
): Promise<void> {
  // Does this league enforce that drivers race the car they registered?
  const carEnforced = CAR_ENFORCED_LEAGUE_SLUGS.has(leagueSlug);

  // Minimum race distance (%) needed to be classified. Drives the disconnect
  // rule below: a disconnect at/above this counts as DNF (driver completed
  // enough to be scored), below it counts as DSQ (treated as a forfeit).
  const seasonScoring = await prisma.season.findUnique({
    where: { id: seasonId },
    select: { scoringSystem: { select: { racePointsMinDistancePct: true } } },
  });
  const racePointsMinPct =
    seasonScoring?.scoringSystem?.racePointsMinDistancePct ?? 50;

  // Round meta — needed for the Blob archive path (roundNumber) and to clean
  // up the previously-archived JSON on re-import.
  const roundMeta = await prisma.round.findUnique({
    where: { id: roundId },
    select: { roundNumber: true, resultJsonBlobUrl: true },
  });

  // Results-only league: register everyone in the result first.
  if (isResultsOnlyLeague(leagueSlug)) {
    await autoRegisterResultDrivers(
      seasonId,
      parsed.sessions.filter((s) => s.kind === "RACE").flatMap((s) => s.drivers),
      (admin as { id?: string } | null)?.id ?? null
    );
  }

  // Pull season roster + build cust_id → registrationId map
  const registrations = await prisma.registration.findMany({
    where: { seasonId, status: "APPROVED" },
    include: {
      user: true,
      car: { select: { id: true, name: true, iracingCarId: true } },
      extraTeams: { select: { teamId: true, carClassId: true } },
    },
  });
  const memberMap = new Map<
    number,
    {
      regId: string;
      userId: string;
      currentCountry: string | null;
      currentCarId: string | null;
      currentStartNumber: string | null;
      /** CLS team this driver is registered with (team events). */
      teamId: string | null;
      /** Extra teams (TeamMembership) with the driver's class in each. */
      extraTeams: { teamId: string; carClassId: string | null }[];
      /** CLS car class from the registration — the reliable class source for
       *  team results (iRacing's class short names don't match our codes). */
      carClassId: string | null;
      /** Car the driver registered with — the source of truth for enforcement. */
      registeredCarId: string | null;
      registeredCarName: string | null;
      /** iRacing car_id of the registered car (null on legacy/unlinked rows). */
      registeredCarIracingId: number | null;
    }
  >();
  for (const reg of registrations) {
    const raw = reg.user.iracingMemberId;
    if (!raw) continue;
    const id = parseInt(raw, 10);
    if (Number.isNaN(id)) continue;
    memberMap.set(id, {
      regId: reg.id,
      userId: reg.userId,
      currentCountry: reg.user.countryCode,
      currentCarId: reg.carId,
      currentStartNumber: reg.startNumber,
      teamId: reg.teamId,
      extraTeams: reg.extraTeams,
      carClassId: reg.carClassId,
      registeredCarId: reg.carId,
      registeredCarName: reg.car?.name ?? null,
      registeredCarIracingId: reg.car?.iracingCarId ?? null,
    });
  }

  // REPLACE policy: wipe existing race results for this round. Team results
  // go too — TeamRoundDriver rows cascade from TeamResult.
  await prisma.raceResult.deleteMany({ where: { roundId } });
  await prisma.teamResult.deleteMany({ where: { roundId } });

  // Build qualifying lookup (cust_id → fastest lap in qualify in ms)
  const qualSession = parsed.sessions.find((s) => s.kind === "QUALIFY");
  const qualByCustId = new Map<number, number | null>();
  if (qualSession) {
    for (const d of qualSession.drivers) {
      const ms = d.bestLapMs ?? d.qualLapMs ?? null;
      qualByCustId.set(d.custId, ms);
    }
  }

  const unmatchedSet = new Map<number, UnmatchedDriver>();
  const dqDrivers: DqDriver[] = [];
  let totalCreated = 0;
  const raceSessions = parsed.sessions.filter((s) => s.kind === "RACE");

  for (const session of raceSessions) {
    for (const d of session.drivers) {
      const reg = memberMap.get(d.custId);
      if (!reg) {
        if (!unmatchedSet.has(d.custId)) {
          unmatchedSet.set(d.custId, {
            custId: d.custId,
            displayName: d.displayName,
          });
        }
        continue;
      }

      // Update country code on user if differs and we have one
      if (d.countryCode && d.countryCode !== reg.currentCountry) {
        await prisma.user.update({
          where: { id: reg.userId },
          data: { countryCode: d.countryCode },
        });
        reg.currentCountry = d.countryCode;
      }

      // Update startNumber from livery.car_number when present + numeric.
      // Stored as text (leading zeros preserved, e.g. "05").
      const carNumStr = (d as { carNumber?: string | null }).carNumber;
      if (carNumStr) {
        const num = carNumStr.trim();
        if (/^\d{1,4}$/.test(num) && num !== reg.currentStartNumber) {
          await prisma.registration.update({
            where: { id: reg.regId },
            data: { startNumber: num },
          });
          reg.currentStartNumber = num;
        }
      }

      const distancePct =
        session.maxLaps > 0
          ? Math.min(100, Math.floor((d.lapsComplete / session.maxLaps) * 100))
          : 0;

      const resolvedCarId = await resolveCarId(
        seasonId,
        d.carIracingId ?? 0,
        d.carName ?? "",
        d.carClassShortName
      );

      // CAR-MATCH ENFORCEMENT (IEC + GT3 WCT): the driver must race the exact
      // car they registered. A deviation disqualifies the result. We compare by
      // iRacing car_id — NOT internal Car-row id — because resolveCarId may
      // create a fresh Car row when iRacing's car name has drifted (e.g. "BMW
      // M4 GT3 EVO", "Mercedes-AMG GT3 2020"), which would make the same
      // physical car resolve to a different row and trigger a false DSQ.
      // We only flag when we can PROVE a mismatch: the registered car has a
      // known iRacing id AND the driven car_id is known AND they differ. If the
      // registered car has no iRacing id (legacy/unlinked row), we cannot prove
      // anything, so we do not disqualify.
      //
      // TEAM EVENTS (IEC): a driver may race for any team in any car — only
      // the TEAM must race the car it registered. That check runs per car in
      // the team block below, so no per-driver check here.
      const drivenCarIracingId = d.carIracingId ?? null;
      const carMismatch =
        carEnforced &&
        session.teams.length === 0 &&
        reg.registeredCarIracingId != null &&
        !!drivenCarIracingId &&
        drivenCarIracingId !== reg.registeredCarIracingId;

      // Result status. A wrong-car DSQ (car-enforced leagues) takes precedence.
      // Disconnect rule (all leagues): a disconnect is recorded as DNF when the
      // driver completed at least the minimum race distance to be classified,
      // otherwise DSQ (forfeit — no clean-race credit). iRacing reports a drop
      // as reason_out = "Disconnected"; the parser maps that to DSQ by default,
      // so we re-decide here using the actual distance.
      let finishStatus: "CLASSIFIED" | "DNF" | "DNS" | "DSQ" = carMismatch
        ? "DSQ"
        : d.finishStatus;
      let dqNote: string | null = carMismatch
        ? `Auto-DQ: drove "${d.carName ?? "unknown car"}" but registered "${reg.registeredCarName ?? "unknown car"}"`
        : null;
      if (!carMismatch && /disconnect/i.test(d.reasonOut)) {
        if (distancePct >= racePointsMinPct) {
          finishStatus = "DNF";
          dqNote = `Disconnect at ${distancePct}% distance — classified as DNF (≥ ${racePointsMinPct}% minimum)`;
        } else {
          finishStatus = "DSQ";
          dqNote = `Disconnect at ${distancePct}% distance — DSQ (below ${racePointsMinPct}% minimum)`;
        }
      }

      await prisma.raceResult.create({
        data: {
          roundId,
          registrationId: reg.regId,
          raceNumber: session.raceNumber,
          finishPosition: d.finishPosition,
          startPosition: d.startingPosition,
          lapsCompleted: d.lapsComplete,
          raceDistancePct: distancePct,
          bestLapTimeMs: d.bestLapMs,
          qualifyingTimeMs: qualByCustId.get(d.custId) ?? null,
          iRating: d.iRating,
          incidents: d.incidents,
          finishStatus,
          carId: resolvedCarId,
          notes: dqNote,
        },
      });

      if (carMismatch) {
        dqDrivers.push({
          displayName: d.displayName,
          drovenCar: d.carName ?? "unknown car",
          registeredCar: reg.registeredCarName ?? "unknown car",
        });
      }

      // Keep the registration's "current car" in sync with the latest result —
      // but NOT for car-enforced leagues, where the registered car is the fixed
      // source of truth (otherwise a deviation could never be detected).
      if (!carEnforced && resolvedCarId && resolvedCarId !== reg.currentCarId) {
        await prisma.registration.update({
          where: { id: reg.regId },
          data: { carId: resolvedCarId },
        });
        reg.currentCarId = resolvedCarId;
      }
      totalCreated++;
    }
  }

  // ---- TEAM RESULTS (team events, e.g. IEC) ----------------------------
  // The round page and the team standings read TeamResult / TeamRoundDriver.
  // Without them a team round renders as a flat list of individual drivers
  // instead of per-class team tables, and team standings stay empty.
  //
  // Team resolution: see src/lib/team-match.ts (name → learned iRacing id →
  // crew majority by laps; a team is never given to two cars of one race).
  // On a name/crew match the iRacing id is written back so later rounds
  // resolve directly. Points stay 0 — the round page and standings.ts derive team
  // race points from scoringSystem.pointsTable[classPosition], the same as
  // for the historic script-imported rounds.
  let teamsCreated = 0;
  const unmatchedTeams = new Set<string>();
  // Drivers may race for another team than the one they registered with
  // (Thomas, 2026-10-31) — no warning for that any more.
  const seasonTeams = await prisma.team.findMany({
    where: { seasonId },
    select: {
      id: true,
      name: true,
      // The team's registered car = the car its OWN drivers (home team, not
      // guests via TeamMembership) registered with.
      registrations: {
        where: { status: "APPROVED", isTeamManager: false },
        select: { car: { select: { name: true, iracingCarId: true } } },
      },
    },
  });
  const teamCarById = new Map<string, { iracingId: number; name: string }>();
  for (const st of seasonTeams) {
    const votes = new Map<number, { n: number; name: string }>();
    for (const r of st.registrations) {
      const id = r.car?.iracingCarId;
      if (id == null) continue;
      const v = votes.get(id) ?? { n: 0, name: r.car?.name ?? "unknown car" };
      v.n++;
      votes.set(id, v);
    }
    const best = [...votes.entries()].sort((a, b) => b[1].n - a[1].n)[0];
    if (best) teamCarById.set(st.id, { iracingId: best[0], name: best[1].name });
  }
  // The team's registered class = majority class of its OWN entered drivers
  // (home or extra membership, managers excluded). Used when nobody in this
  // race's crew is entered with the team — IEC Road Atlanta 2026-11-28: two
  // Alemannia drivers swapped cars, and each car took the class of the guest
  // who drove it (P217 listed under Porsche Cup and vice versa).
  const teamClassById = new Map<string, string>();
  for (const st of seasonTeams) {
    const votes = new Map<string, number>();
    for (const reg of registrations) {
      if (reg.isTeamManager || !isInTeam(reg, st.id)) continue;
      const c = classInTeam(reg, st.id);
      if (c) votes.set(c, (votes.get(c) ?? 0) + 1);
    }
    const best = [...votes.entries()].sort((a, b) => b[1] - a[1])[0];
    if (best) teamClassById.set(st.id, best[0]);
  }
  const teamIdByNormName = new Map(
    seasonTeams.map((st) => [normTeamName(st.name), st.id])
  );
  const teamNameById = new Map(seasonTeams.map((st) => [st.id, st.name]));
  for (const session of raceSessions) {
    if (session.teams.length === 0) continue;
    const driverByCustId = new Map(session.drivers.map((d) => [d.custId, d]));
    const usedTeams = new Set<string>();
    // Pass 1: cars that name their team (team name or a learned iRacing team
    // id) reserve it, so a crew vote of an EARLIER car in the file can no
    // longer take it. IEC Road Atlanta 2026-11-28: two Alemannia drivers swapped
    // cars; the P217 crew voted "Yellow" first and the Porsche, whose iRacing id
    // pointed at Yellow, was pushed onto the P217 team — both cars auto-DQ'd.
    const idTeamByIndex = await Promise.all(
      session.teams.map((t) =>
        prisma.team.findFirst({
          where: { seasonId, iracingTeamId: t.iracingTeamId },
          select: { id: true },
        })
      )
    );
    const reservedBy = reserveNamedTeams(
      session.teams.map((t, i) => ({
        displayName: t.displayName,
        teamIdByIracingId: idTeamByIndex[i]?.id ?? null,
      })),
      teamIdByNormName
    );
    for (const [ti, t] of session.teams.entries()) {
      const regs = t.driverCustIds
        .map((c) => memberMap.get(c))
        .filter((r): r is NonNullable<typeof r> => !!r);

      const byIracingId = idTeamByIndex[ti];
      const blocked = new Set(usedTeams);
      for (const [teamId, owner] of reservedBy) if (owner !== ti) blocked.add(teamId);
      const match = pickClsTeam({
        displayName: t.displayName,
        teamIdByIracingId: byIracingId?.id ?? null,
        teamIdByNormName,
        crew: t.driverCustIds
          .map((c) => ({ reg: memberMap.get(c), d: driverByCustId.get(c) }))
          .filter((x) => !!x.reg)
          // A driver in several teams votes for each of them.
          .flatMap((x) =>
            teamIdsOf(x.reg!).map((teamId) => ({
              teamId,
              laps: x.d?.lapsComplete ?? 0,
            }))
          ),
        used: blocked,
      });
      const clsTeamId: string | null = match?.teamId ?? null;
      if (match && match.via !== "iracing-id") {
        // Remember the iRacing id — unless another team already claims it
        // (Team.iracingTeamId is @unique across seasons).
        const taken = await prisma.team.findUnique({
          where: { iracingTeamId: t.iracingTeamId },
          select: { id: true },
        });
        if (!taken) {
          await prisma.team.update({
            where: { id: match.teamId },
            data: { iracingTeamId: t.iracingTeamId },
          });
        }
      }
      if (!clsTeamId) {
        unmatchedTeams.add(t.displayName || `#${t.iracingTeamId}`);
        continue;
      }
      // TeamResult is unique on (roundId, teamId, raceNumber); pickClsTeam
      // never hands out a team twice within one race.
      usedTeams.add(clsTeamId);

      // CAR-MATCH ENFORCEMENT for team events: the TEAM must race the car it
      // registered (whoever drives it). Same "only when provable" rule as the
      // solo check: both iRacing car ids known and different.
      const teamCar = teamCarById.get(clsTeamId);
      const teamCarMismatch =
        carEnforced &&
        !!teamCar &&
        !!t.carIracingId &&
        t.carIracingId !== teamCar.iracingId;

      const teamDistancePct =
        session.maxLaps > 0
          ? Math.min(100, Math.floor((t.lapsComplete / session.maxLaps) * 100))
          : 0;
      // Class comes from the drivers' registrations: iRacing's class short
      // names ("GT3 2025", "Dallara P217", "Porsche 992.2") do not match the
      // CLS shortCodes (GT3, LMP2, PCUP).
      // A driver's class FOR THIS TEAM (extra teams carry their own class);
      // crew members actually entered with the team win over guests; an
      // all-guest crew takes the team's registered class, not their own.
      const teamCarClassId =
        regs
          .filter((r) => isInTeam(r, clsTeamId))
          .map((r) => classInTeam(r, clsTeamId))
          .find((c) => c != null) ??
        teamClassById.get(clsTeamId) ??
        regs.find((r) => r.carClassId)?.carClassId ??
        null;
      const teamCarId = await resolveCarId(
        seasonId,
        t.carIracingId ?? 0,
        t.carName ?? "",
        t.carClassShortName
      );

      const teamResult = await prisma.teamResult.create({
        data: {
          roundId,
          teamId: clsTeamId,
          raceNumber: session.raceNumber,
          finishPosition: t.finishPosition,
          classPosition: t.classPosition,
          lapsCompleted: t.lapsComplete,
          raceDistancePct: teamDistancePct,
          totalTimeMs: t.totalTimeMs,
          bestLapTimeMs: t.bestLapMs,
          totalIncidents: t.incidents,
          finishStatus: teamCarMismatch ? "DSQ" : t.finishStatus,
          startPosition: t.startingPosition,
          carId: teamCarId,
          carClassId: teamCarClassId,
        },
      });

      // One participation per driver who took a stint, in file order.
      const seenRegs = new Set<string>();
      for (const custId of t.driverCustIds) {
        const reg = memberMap.get(custId);
        const d = driverByCustId.get(custId);
        if (!reg || !d || seenRegs.has(reg.regId)) continue;
        seenRegs.add(reg.regId);
        await prisma.teamRoundDriver.create({
          data: {
            teamResultId: teamResult.id,
            registrationId: reg.regId,
            lapsCompleted: d.lapsComplete,
            lapsLed: d.lapsLed,
            bestLapTimeMs: d.bestLapMs,
            averageLapMs: d.avgLapMs,
            incidents: d.incidents,
            iRating: d.iRating,
            finishStatus: d.finishStatus,
          },
        });
      }
      if (teamCarMismatch && teamCar) {
        // The crew's own results in this car go too (driver standings).
        await prisma.raceResult.updateMany({
          where: {
            roundId,
            raceNumber: session.raceNumber,
            registrationId: { in: [...seenRegs] },
          },
          data: {
            finishStatus: "DSQ",
            notes: `Auto-DQ: team ${teamNameById.get(clsTeamId) ?? "?"} drove "${t.carName ?? "unknown car"}" but registered "${teamCar.name}"`,
          },
        });
        dqDrivers.push({
          displayName: `Team ${teamNameById.get(clsTeamId) ?? t.displayName}`,
          drovenCar: t.carName ?? "unknown car",
          registeredCar: teamCar.name,
        });
      }
      teamsCreated++;
    }
  }

  await recomputeRoundScoring(prisma, roundId);

  // Archive the raw uploaded JSON to Vercel Blob so it can be downloaded again
  // later — both in admin and, once the round is published, on the public
  // results page. Best-effort: a Blob failure must never fail the import (the
  // results are already saved). Overwrites the previous archive on re-import.
  if (roundMeta && text === null) {
    // result from race logs: the old eventresult archive no longer matches
    if (roundMeta.resultJsonBlobUrl)
      await prisma.round.update({ where: { id: roundId }, data: { resultJsonBlobUrl: null } });
  } else if (roundMeta && text !== null) {
    try {
      if (roundMeta.resultJsonBlobUrl) {
        try {
          await del(roundMeta.resultJsonBlobUrl);
        } catch {
          /* ignore — old blob may already be gone */
        }
      }
      const base = blobBase(leagueSlug, seasonId, roundMeta.roundNumber);
      const archived = await put(`${base}/eventresult.json`, text, {
        access: "public",
        contentType: "application/json",
        addRandomSuffix: true,
      });
      await prisma.round.update({
        where: { id: roundId },
        data: { resultJsonBlobUrl: archived.url },
      });
    } catch {
      /* archiving is best-effort — leave resultJsonBlobUrl unchanged */
    }
  }

  revalidatePath(
    `/admin/leagues/${leagueSlug}/seasons/${seasonId}/rounds/${roundId}`
  );
  revalidatePath(
    `/leagues/${leagueSlug}/seasons/${seasonId}/rounds/${roundId}`
  );
  revalidatePath(`/leagues/${leagueSlug}/seasons/${seasonId}/standings`);

  const unmatched = Array.from(unmatchedSet.values());
  redirect(
    `/admin/leagues/${leagueSlug}/seasons/${seasonId}/rounds/${roundId}/import-json?${text === null ? "source=racelog&" : ""}${buildSummaryQuery(
      totalCreated,
      raceSessions.length,
      unmatched,
      dqDrivers,
      teamsCreated,
      [...unmatchedTeams]
    )}`
  );
}
