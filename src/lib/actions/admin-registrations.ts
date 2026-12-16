"use server";

import { KNOWN_TEAM_VALUE_PREFIX, findOrCreateSeasonTeam } from "@/lib/league-team-names";
import { leaveTeam } from "@/lib/team-membership-writes";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-helpers";
import { clearGuestRounds, noteGuestRoundsOnRating } from "@/lib/proam-guest";
import { clearCrWithdrawn, stampCrWithdrawn } from "@/lib/cas-rating-data";
import { teamSizeLimit, countTeamMembers } from "@/lib/team-limit";
import { parseStartNumberInput } from "@/lib/start-number";
import {
  recomputeWaitlistForSeason,
  setRegistrationWaitlisted,
  setRegistrationRetired,
} from "@/lib/waitlist";
import {
  clearInvitationNotice,
  notifyInvitationSent,
} from "@/lib/iracing-invite-notice";
import { CAS_DISCORD_INVITE, approvalBlock, casDiscordState } from "@/lib/cas-discord-member";
import type { RegistrationStatus, ProAmClass } from "@prisma/client";

/**
 * Approval needs the driver on the CAS Discord (Thomas, 2026-12-10). Refused
 * = back to the roster with the reason; Discord not reachable never blocks.
 */
async function requireOnCasDiscord(registrationId: string, backTo?: string): Promise<void> {
  const reg = await prisma.registration.findUnique({
    where: { id: registrationId },
    select: {
      userId: true,
      seasonId: true,
      isTeamManager: true,
      user: { select: { firstName: true, lastName: true } },
      season: { select: { league: { select: { slug: true, discordGuildId: true } } } },
    },
  });
  if (!reg || reg.isTeamManager) return;
  const why = approvalBlock(
    await casDiscordState(reg.userId, reg.season.league.discordGuildId, true)
  );
  if (!why) return;
  const name = `${reg.user.firstName ?? ""} ${reg.user.lastName ?? ""}`.trim() || "This driver";
  redirect(
    `${backTo ?? `/admin/leagues/${reg.season.league.slug}/seasons/${reg.seasonId}/roster`}?error=${encodeURIComponent(
      `Not approved: ${name} ${why}. Being on the CAS Discord (${CAS_DISCORD_INVITE}) is required - to approve anyway, use "Approve anyway" in the roster or the checkbox on the edit page.`
    )}`
  );
}

/**
 * `overrideDiscord`: the admin approves a driver who is not on the CAS Discord
 * on purpose (Thomas, 2026-12-11: a driver the DM cannot reach, already
 * invited in iRacing - the admin must always be able to decide).
 */
export async function approveRegistration(registrationId: string, overrideDiscord: unknown = false) {
  const admin = await requireAdmin();
  // strictly true: a <form action={approveRegistration.bind(null, id)}> passes
  // its FormData here, which must NOT count as an override
  if (overrideDiscord === true) {
    console.log(`[approve] ${registrationId}: CAS Discord check overridden by ${admin.id}`);
  } else {
    await requireOnCasDiscord(registrationId);
  }

  const reg = await prisma.registration.update({
    where: { id: registrationId },
    data: {
      status: "APPROVED",
      approvedById: admin.id,
      approvedAt: new Date(),
    },
    include: { season: { include: { league: true } } },
  });

  // Reconcile the whole season's waiting list by registration order (so the
  // earliest 50 always hold the grid, regardless of approval order).
  await recomputeWaitlistForSeason(reg.seasonId);

  revalidatePath(
    `/admin/leagues/${reg.season.league.slug}/seasons/${reg.seasonId}/roster`
  );
  revalidatePath(
    `/leagues/${reg.season.league.slug}/seasons/${reg.seasonId}`
  );
}

export async function rejectRegistration(registrationId: string) {
  await requireAdmin();

  const reg = await prisma.registration.update({
    where: { id: registrationId },
    data: {
      status: "REJECTED",
      approvedById: null,
      approvedAt: null,
      waitlistedAt: null,
    },
    include: { season: { include: { league: true } } },
  });

  // A confirmed driver leaving may free a seat for the next on the waiting list.
  after(async () => {
    try {
      await recomputeWaitlistForSeason(reg.seasonId);
    } catch {
      /* swallow — promotion is best-effort */
    }
  });

  revalidatePath(
    `/admin/leagues/${reg.season.league.slug}/seasons/${reg.seasonId}/roster`
  );
  revalidatePath(
    `/leagues/${reg.season.league.slug}/seasons/${reg.seasonId}`
  );
}

/** Admin: move a waiting-list driver up into a confirmed seat (DMs them). */
export async function promoteWaitlistRegistration(registrationId: string) {
  await requireAdmin();
  const reg = await prisma.registration.findUnique({
    where: { id: registrationId },
    select: { seasonId: true, season: { select: { league: { select: { slug: true } } } } },
  });
  if (!reg) return;
  await setRegistrationWaitlisted(registrationId, false);
  revalidatePath(
    `/admin/leagues/${reg.season.league.slug}/seasons/${reg.seasonId}/roster`
  );
  revalidatePath(`/leagues/${reg.season.league.slug}/seasons/${reg.seasonId}`);
}

/** Admin: move a confirmed driver onto the waiting list. */
export async function demoteToWaitlist(registrationId: string) {
  await requireAdmin();
  const reg = await prisma.registration.findUnique({
    where: { id: registrationId },
    select: { seasonId: true, season: { select: { league: { select: { slug: true } } } } },
  });
  if (!reg) return;
  await setRegistrationWaitlisted(registrationId, true);
  revalidatePath(
    `/admin/leagues/${reg.season.league.slug}/seasons/${reg.seasonId}/roster`
  );
  revalidatePath(`/leagues/${reg.season.league.slug}/seasons/${reg.seasonId}`);
}

/**
 * Admin: retire (or un-retire) a driver from the season. Retiring keeps their
 * points and finishing position (results untouched) but frees their grid seat
 * — the next waiting-list driver is auto-promoted and DM'd. Reversible.
 */
export async function retireRegistration(registrationId: string, retired: boolean) {
  await requireAdmin();
  const reg = await prisma.registration.findUnique({
    where: { id: registrationId },
    select: { seasonId: true, season: { select: { league: { select: { slug: true } } } } },
  });
  if (!reg) return;
  await setRegistrationRetired(registrationId, retired);
  revalidatePath(
    `/admin/leagues/${reg.season.league.slug}/seasons/${reg.seasonId}/roster`
  );
  revalidatePath(`/leagues/${reg.season.league.slug}/seasons/${reg.seasonId}`);
  revalidatePath(
    `/leagues/${reg.season.league.slug}/seasons/${reg.seasonId}/standings`
  );
}

export type DeleteRegistrationResult =
  | { ok: true; name: string }
  | { ok: false; error: string };

/**
 * Admin: DELETE a registration outright — the driver disappears from the
 * roster instead of lingering as Withdrawn or Rejected.
 *
 * Refuses as soon as anything is hanging off the registration that carries
 * championship history: race results, steward penalties, incident reports
 * (filed by or against the driver) and team line-up rows. Deleting those
 * would silently rewrite finished rounds, so the admin is told exactly what
 * is in the way and pointed at Withdrawn / Retire instead.
 *
 * RSVPs and one-race fill-in offers are purely forward-looking and are
 * cascaded away with the row (schema `onDelete: Cascade`). The User account
 * is never touched — the person may be registered in other seasons, and a
 * CLS login must not disappear because one roster entry was tidied up.
 */
export async function deleteRegistration(
  registrationId: string
): Promise<DeleteRegistrationResult> {
  await requireAdmin();

  const reg = await prisma.registration.findUnique({
    where: { id: registrationId },
    select: {
      id: true,
      seasonId: true,
      user: { select: { firstName: true, lastName: true } },
      season: { select: { league: { select: { slug: true } } } },
    },
  });
  if (!reg) return { ok: false, error: "That registration no longer exists." };

  const name = `${reg.user.firstName} ${reg.user.lastName}`.trim();

  const [results, penalties, involved, reported, lineUps] = await Promise.all([
    prisma.raceResult.count({ where: { registrationId } }),
    prisma.penalty.count({ where: { registrationId } }),
    prisma.incidentReportInvolvedDriver.count({ where: { registrationId } }),
    prisma.incidentReport.count({
      where: { reporterRegistrationId: registrationId },
    }),
    prisma.teamRoundDriver.count({ where: { registrationId } }),
  ]);

  const plural = (n: number, one: string, many: string) =>
    `${n} ${n === 1 ? one : many}`;
  const blockers: string[] = [];
  if (results > 0) blockers.push(plural(results, "race result", "race results"));
  if (penalties > 0) blockers.push(plural(penalties, "penalty", "penalties"));
  if (involved > 0)
    blockers.push(plural(involved, "incident report", "incident reports"));
  if (reported > 0)
    blockers.push(plural(reported, "filed report", "filed reports"));
  if (lineUps > 0)
    blockers.push(plural(lineUps, "team line-up entry", "team line-up entries"));

  if (blockers.length > 0) {
    return {
      ok: false,
      error:
        `${name} can't be deleted — ${blockers.join(", ")} still reference ` +
        `this registration, and removing it would change finished rounds. ` +
        `Set the registration to Withdrawn, or retire the driver, instead.`,
    };
  }

  await prisma.registration.delete({ where: { id: registrationId } });

  // The seat is free now: promote the next driver off the waiting list.
  try {
    await recomputeWaitlistForSeason(reg.seasonId);
  } catch {
    // Never let a waiting-list hiccup undo a completed deletion.
  }

  const slug = reg.season.league.slug;
  revalidatePath(`/admin/leagues/${slug}/seasons/${reg.seasonId}/roster`);
  revalidatePath(`/leagues/${slug}/seasons/${reg.seasonId}`);
  revalidatePath(`/leagues/${slug}/seasons/${reg.seasonId}/standings`);
  revalidatePath("/registrations");

  return { ok: true, name };
}

export async function updateRegistration(
  leagueSlug: string,
  seasonId: string,
  registrationId: string,
  formData: FormData
) {
  const admin = await requireAdmin();

  const status = String(formData.get("status") ?? "PENDING") as RegistrationStatus;
  let startNumber: string | null;
  try {
    startNumber = parseStartNumberInput(formData.get("startNumber"));
  } catch {
    redirect(
      `/admin/leagues/${leagueSlug}/seasons/${seasonId}/roster/${registrationId}/edit?error=Start+number+must+be+1-4+digits`
    );
  }
  const teamRaw = String(formData.get("teamId") ?? "").trim();
  // "new:<name>" = a team from an earlier season of the league: create it in
  // this season under exactly that name (or reuse it if it exists by now).
  const teamId = teamRaw.startsWith(KNOWN_TEAM_VALUE_PREFIX)
    ? await findOrCreateSeasonTeam(prisma, seasonId, teamRaw.slice(KNOWN_TEAM_VALUE_PREFIX.length))
    : teamRaw || null;
  const carClassId = String(formData.get("carClassId") ?? "").trim() || null;
  const proAmClassRaw = String(formData.get("proAmClass") ?? "").trim();
  const proAmClass: ProAmClass | null =
    proAmClassRaw === "PRO" || proAmClassRaw === "AM"
      ? (proAmClassRaw as ProAmClass)
      : null;
  const notes = String(formData.get("notes") ?? "").trim() || null;

  const baseData = {
    status,
    startNumber,
    teamId,
    carClassId,
    proAmClass,
    notes,
  };

  // Turning a registration into APPROVED needs the CAS Discord; an already
  // approved one can still be edited.
  if (status === "APPROVED") {
    const before = await prisma.registration.findUnique({
      where: { id: registrationId },
      select: { status: true },
    });
    if (before && before.status !== "APPROVED" && formData.get("overrideDiscord") !== "on") {
      await requireOnCasDiscord(
        registrationId,
        `/admin/leagues/${leagueSlug}/seasons/${seasonId}/roster/${registrationId}/edit`
      );
    }
  }

  const data =
    status === "APPROVED"
      ? { ...baseData, approvedById: admin.id, approvedAt: new Date() }
      : { ...baseData, approvedById: null, approvedAt: null };

  // Per-team driver cap — applies to admins too. Exclude this registration's
  // own driver from the count so re-saving a driver who is already on the
  // team is never blocked.
  if (teamId) {
    const season = await prisma.season.findUnique({
      where: { id: seasonId },
      select: { teamMaxDrivers: true },
    });
    const limit = teamSizeLimit({
      leagueSlug,
      teamMaxDrivers: season?.teamMaxDrivers ?? null,
    });
    if (limit != null) {
      const reg = await prisma.registration.findUnique({
        where: { id: registrationId },
        select: { userId: true },
      });
      const occupied = await countTeamMembers(teamId, reg?.userId);
      if (occupied >= limit) {
        redirect(
          `/admin/leagues/${leagueSlug}/seasons/${seasonId}/roster/${registrationId}/edit?error=${encodeURIComponent(
            `That team already has the maximum of ${limit} drivers.`
          )}`
        );
      }
    }
  }

  // Team-mode seasons: sync the driver's ADDITIONAL teams (TeamMembership).
  // Only when the edit form carried the section, so other callers never wipe
  // them. New extra teams obey the per-team cap like the home team does.
  if (formData.get("extraTeamsOnForm") === "1") {
    const wanted = [
      ...new Set(
        formData
          .getAll("extraTeamIds")
          .map((v) => String(v).trim())
          .filter((id) => id && id !== teamId)
      ),
    ];
    const valid = await prisma.team.findMany({
      where: { id: { in: wanted }, seasonId },
      select: { id: true, name: true },
    });
    const current = await prisma.teamMembership.findMany({
      where: { registrationId },
      select: { teamId: true },
    });
    const season = await prisma.season.findUnique({
      where: { id: seasonId },
      select: { teamMaxDrivers: true },
    });
    const limit = teamSizeLimit({
      leagueSlug,
      teamMaxDrivers: season?.teamMaxDrivers ?? null,
    });
    const reg = await prisma.registration.findUnique({
      where: { id: registrationId },
      select: { userId: true },
    });
    for (const t of valid) {
      const isNew = !current.some((c) => c.teamId === t.id);
      if (isNew && limit != null) {
        const occupied = await countTeamMembers(t.id, reg?.userId);
        if (occupied >= limit) {
          redirect(
            `/admin/leagues/${leagueSlug}/seasons/${seasonId}/roster/${registrationId}/edit?error=${encodeURIComponent(
              `"${t.name}" already has the maximum of ${limit} drivers.`
            )}`
          );
        }
      }
    }
    await prisma.teamMembership.deleteMany({
      where: { registrationId, teamId: { notIn: valid.map((t) => t.id) } },
    });
    for (const t of valid) {
      const cls = String(formData.get(`extraTeamClass:${t.id}`) ?? "").trim() || null;
      await prisma.teamMembership.upsert({
        where: { teamId_registrationId: { teamId: t.id, registrationId } },
        update: { carClassId: cls },
        create: { teamId: t.id, registrationId, carClassId: cls },
      });
    }
  }

  const before = await prisma.registration.findUnique({
    where: { id: registrationId },
    select: { proAmClass: true },
  });
  await prisma.registration.update({
    where: { id: registrationId },
    data: status === "APPROVED" ? data : { ...data, waitlistedAt: null },
  });
  if (status === "WITHDRAWN") await stampCrWithdrawn(prisma, registrationId);
  else if (status === "APPROVED") await clearCrWithdrawn(prisma, registrationId);
  // First Pro/Am classification: the rounds already raced stay intro races.
  await noteGuestRoundsOnRating(prisma, registrationId, before?.proAmClass ?? null, proAmClass);

  // Keep the waiting list consistent (order-proof, by registration date) —
  // handles both "now approved → maybe waitlist" and "left the grid → promote
  // the next in line".
  await recomputeWaitlistForSeason(seasonId);

  revalidatePath(
    `/admin/leagues/${leagueSlug}/seasons/${seasonId}/roster`
  );
  revalidatePath(`/leagues/${leagueSlug}/seasons/${seasonId}`);
  redirect(`/admin/leagues/${leagueSlug}/seasons/${seasonId}/roster`);
}

const ADMIN_CHECK_FIELDS = new Set([
  "startingFeePaid",
  "iracingInvitationSent",
  "iracingInvitationAccepted",
]);

const ADMIN_CHECK_VALUES = new Set(["PENDING", "YES", "NO", "FREE"]);

export async function updateRegistrationFlag(formData: FormData) {
  await requireAdmin();
  const registrationId = String(formData.get("registrationId") ?? "");
  const field = String(formData.get("field") ?? "");
  const value = String(formData.get("value") ?? "");

  if (!registrationId) throw new Error("registrationId required");
  if (!ADMIN_CHECK_FIELDS.has(field)) throw new Error("Invalid field");
  if (!ADMIN_CHECK_VALUES.has(value)) throw new Error("Invalid value");
  if (value === "FREE" && field !== "startingFeePaid") throw new Error("Invalid value");

  // Atomic, so a double submit can only count as one change to Sent.
  const inviteBecameSent =
    field === "iracingInvitationSent" &&
    value === "YES" &&
    (
      await prisma.registration.updateMany({
        where: { id: registrationId, iracingInvitationSent: { not: "YES" } },
        data: { iracingInvitationSent: "YES" },
      })
    ).count > 0;

  const reg = await prisma.registration.update({
    where: { id: registrationId },
    // The field name is whitelisted above; cast is necessary because the key
    // is a runtime string here.
    data: { [field]: value } as never,
    include: { season: { include: { league: true } } },
  });

  if (inviteBecameSent) {
    await notifyInvitationSent(registrationId);
  } else if (field === "iracingInvitationSent" && value !== "YES") {
    await clearInvitationNotice(registrationId);
  }

  revalidatePath(
    `/admin/leagues/${reg.season.league.slug}/seasons/${reg.seasonId}/roster`
  );
}

export async function updateRegistrationCar(formData: FormData): Promise<void> {
  await requireAdmin();
  const registrationId = String(formData.get("registrationId") ?? "");
  const carIdRaw = String(formData.get("carId") ?? "");
  const teamId = String(formData.get("teamId") ?? "");
  if (!registrationId) throw new Error("registrationId required");

  // Empty value = clear the car (None).
  const carId: string | null = carIdRaw ? carIdRaw : null;

  // Row of a team the driver is in as an EXTRA team: the car belongs to that
  // membership, the home team's car (Registration.carId) stays untouched.
  if (teamId) {
    const m = await prisma.teamMembership.findUnique({
      where: { teamId_registrationId: { teamId, registrationId } },
      select: { id: true, registration: { select: { seasonId: true, season: { select: { league: { select: { slug: true } } } } } } },
    });
    if (m) {
      await prisma.teamMembership.update({ where: { id: m.id }, data: { carId } });
      revalidatePath(
        `/admin/leagues/${m.registration.season.league.slug}/seasons/${m.registration.seasonId}/roster`
      );
      return;
    }
  }

  // Use the writeable update's own include so we don't read first; this
  // surfaces any DB-level failure (FK / constraint) on the actual write.
  const updated = await prisma.registration.update({
    where: { id: registrationId },
    data: { carId },
    include: { season: { include: { league: true } } },
  });

  revalidatePath(
    `/admin/leagues/${updated.season.league.slug}/seasons/${updated.seasonId}/roster`
  );
}

const PROAM_VALUES = new Set(["PRO", "AM", "AUTO"]);

export async function setRegistrationProAmClass(formData: FormData) {
  await requireAdmin();
  const registrationId = String(formData.get("registrationId") ?? "");
  const value = String(formData.get("value") ?? "");
  if (!registrationId) throw new Error("registrationId required");
  if (!PROAM_VALUES.has(value)) throw new Error("Invalid value");

  const before = await prisma.registration.findUnique({
    where: { id: registrationId },
    select: { proAmClass: true },
  });
  const newClass = value === "AUTO" ? null : (value as "PRO" | "AM");
  const reg = await prisma.registration.update({
    where: { id: registrationId },
    data: { proAmClass: newClass },
    include: { season: { include: { league: true } } },
  });
  await noteGuestRoundsOnRating(prisma, registrationId, before?.proAmClass ?? null, newClass);
  revalidatePath(
    `/leagues/${reg.season.league.slug}/seasons/${reg.seasonId}/standings`
  );

  revalidatePath(
    `/admin/leagues/${reg.season.league.slug}/seasons/${reg.seasonId}/pro-am`
  );
  revalidatePath(
    `/admin/leagues/${reg.season.league.slug}/seasons/${reg.seasonId}/roster`
  );
}

/**
 * Toggle a driver into / out of the Gentleman Driver Class (GDC). This is a
 * parallel, opt-in class — it never touches proAmClass or any other field.
 */
export async function setRegistrationGdc(formData: FormData) {
  await requireAdmin();
  const registrationId = String(formData.get("registrationId") ?? "");
  const value = String(formData.get("value") ?? "");
  if (!registrationId) throw new Error("registrationId required");
  if (value !== "YES" && value !== "NO") throw new Error("Invalid value");

  const reg = await prisma.registration.update({
    where: { id: registrationId },
    data: { inGdc: value === "YES" },
    include: { season: { include: { league: true } } },
  });

  revalidatePath(
    `/admin/leagues/${reg.season.league.slug}/seasons/${reg.seasonId}/roster`
  );
  revalidatePath(
    `/leagues/${reg.season.league.slug}/seasons/${reg.seasonId}/standings`
  );
}

/**
 * GT3 WCT only: toggle a driver's "Startberechtigt Round 1" (Eligible R1)
 * flag. A waitlisted GT3 WCT driver is only auto-offered a freed round slot
 * when this is true (see src/lib/waitlist.ts:reconcileFillInsForRound).
 * Ignored for other leagues.
 */
export async function setRegistrationEligibleRound1(formData: FormData) {
  await requireAdmin();
  const registrationId = String(formData.get("registrationId") ?? "");
  const value = String(formData.get("value") ?? "");
  if (!registrationId) throw new Error("registrationId required");
  if (value !== "YES" && value !== "NO") throw new Error("Invalid value");

  const reg = await prisma.registration.update({
    where: { id: registrationId },
    data: { eligibleRound1: value === "YES" },
    include: { season: { include: { league: true } } },
  });

  revalidatePath(
    `/admin/leagues/${reg.season.league.slug}/seasons/${reg.seasonId}/roster`
  );
  revalidatePath(`/leagues/${reg.season.league.slug}/seasons/${reg.seasonId}/roster`);
}

export async function applyProAmToTargetSeason(formData: FormData) {
  await requireAdmin();
  const sourceSeasonId = String(formData.get("sourceSeasonId") ?? "");
  const targetSeasonId = String(formData.get("targetSeasonId") ?? "");

  if (!sourceSeasonId || !targetSeasonId)
    throw new Error("Both source and target season IDs required");
  if (sourceSeasonId === targetSeasonId)
    throw new Error("Target must be different from source");

  const [source, target] = await Promise.all([
    prisma.season.findUnique({
      where: { id: sourceSeasonId },
      include: {
        league: true,
        rounds: { where: { countsForChampionship: true } },
        registrations: {
          where: { status: "APPROVED" },
          include: { raceResults: true },
        },
      },
    }),
    prisma.season.findUnique({
      where: { id: targetSeasonId },
      include: {
        league: true,
        registrations: { where: { status: "APPROVED" } },
      },
    }),
  ]);

  if (!source) throw new Error("Source season not found");
  if (!target) throw new Error("Target season not found");
  if (source.leagueId !== target.leagueId)
    throw new Error("Target must be in the same league");

  // Recompute the Pro/Am classification (same algorithm as the page).
  const totalRounds = source.rounds.length;
  const minStarts = Math.ceil(totalRounds / 2);
  const dropWorst = Math.floor(totalRounds / 4);
  const keepN = Math.max(1, totalRounds - dropWorst);
  const proPercent = 0.3;

  type Row = {
    registrationId: string;
    userId: string;
    storedProAmClass: "PRO" | "AM" | null;
    starts: number;
    adjustedAvg: number | null;
    avgIncidents: number;
    eligible: boolean;
  };

  const rows: Row[] = source.registrations.map((reg) => {
    const pointsByRound = new Map<string, number>();
    const incByRound = new Map<string, number>();
    for (const rr of reg.raceResults) {
      const pts =
        rr.rawPointsAwarded +
        rr.participationPointsAwarded -
        rr.manualPenaltyPoints +
        rr.correctionPoints;
      pointsByRound.set(rr.roundId, (pointsByRound.get(rr.roundId) ?? 0) + pts);
      incByRound.set(
        rr.roundId,
        (incByRound.get(rr.roundId) ?? 0) + rr.incidents
      );
    }
    const roundPoints = [...pointsByRound.values()];
    const roundIncidents = [...incByRound.values()];
    const starts = roundPoints.length;
    const eligible = starts >= minStarts;
    let adjustedAvg: number | null = null;
    if (eligible) {
      const sorted = [...roundPoints].sort((a, b) => b - a);
      const keep = sorted.slice(0, Math.min(keepN, sorted.length));
      adjustedAvg = keep.reduce((a, b) => a + b, 0) / keep.length;
    }
    const avgIncidents =
      starts > 0
        ? roundIncidents.reduce((a, b) => a + b, 0) / starts
        : 0;
    return {
      registrationId: reg.id,
      userId: reg.userId,
      storedProAmClass:
        (reg as { proAmClass: "PRO" | "AM" | null }).proAmClass ?? null,
      starts,
      adjustedAvg,
      avgIncidents,
      eligible,
    };
  });

  const eligibleSorted = rows
    .filter((r) => r.eligible)
    .sort((a, b) => {
      const aa = a.adjustedAvg ?? -Infinity;
      const bb = b.adjustedAvg ?? -Infinity;
      if (bb !== aa) return bb - aa;
      return a.avgIncidents - b.avgIncidents;
    });
  const proCount = Math.ceil(eligibleSorted.length * proPercent);
  const proRegIds = new Set(
    eligibleSorted.slice(0, proCount).map((r) => r.registrationId)
  );

  // Final class per source userId. Override (storedProAmClass) wins;
  // otherwise: Pro if eligible & in top 30%, Am if eligible & not, null if not eligible.
  const finalByUserId = new Map<string, "PRO" | "AM" | null>();
  for (const row of rows) {
    let cls: "PRO" | "AM" | null;
    if (row.storedProAmClass) cls = row.storedProAmClass;
    else if (!row.eligible) cls = null;
    else cls = proRegIds.has(row.registrationId) ? "PRO" : "AM";
    finalByUserId.set(row.userId, cls);
  }

  let appliedPro = 0;
  let appliedAm = 0;
  let appliedAuto = 0;
  let skipped = 0;

  for (const targetReg of target.registrations) {
    if (!finalByUserId.has(targetReg.userId)) {
      skipped++;
      continue;
    }
    const cls = finalByUserId.get(targetReg.userId) ?? null;
    await prisma.registration.update({
      where: { id: targetReg.id },
      data: { proAmClass: cls },
    });
    await noteGuestRoundsOnRating(prisma, targetReg.id, targetReg.proAmClass, cls);
    if (cls === "PRO") appliedPro++;
    else if (cls === "AM") appliedAm++;
    else appliedAuto++;
  }

  revalidatePath(
    `/admin/leagues/${source.league.slug}/seasons/${sourceSeasonId}/pro-am`
  );
  revalidatePath(
    `/admin/leagues/${source.league.slug}/seasons/${targetSeasonId}/roster`
  );

  const targetLabel = `${target.name} ${target.year}`;
  redirect(
    `/admin/leagues/${source.league.slug}/seasons/${sourceSeasonId}/pro-am?appliedPro=${appliedPro}&appliedAm=${appliedAm}&appliedAuto=${appliedAuto}&skipped=${skipped}&target=${encodeURIComponent(targetLabel)}`
  );
}

export async function approveTeamRegistrations(formData: FormData) {
  const me = await requireAdmin();
  const teamId = String(formData.get("teamId") ?? "");
  if (!teamId) throw new Error("teamId required");

  const team = await prisma.team.findUnique({
    where: { id: teamId },
    include: { season: { include: { league: true } } },
  });
  if (!team) throw new Error("Team not found");

  await prisma.registration.updateMany({
    where: { teamId, status: "PENDING" },
    data: {
      status: "APPROVED",
      approvedAt: new Date(),
      approvedById: me.id,
    },
  });

  revalidatePath(
    `/admin/leagues/${team.season.league.slug}/seasons/${team.seasonId}/roster`
  );
  revalidatePath(
    `/leagues/${team.season.league.slug}/seasons/${team.seasonId}/roster`
  );
}

export async function rejectTeamRegistrations(formData: FormData) {
  await requireAdmin();
  const teamId = String(formData.get("teamId") ?? "");
  if (!teamId) throw new Error("teamId required");

  const team = await prisma.team.findUnique({
    where: { id: teamId },
    include: { season: { include: { league: true } } },
  });
  if (!team) throw new Error("Team not found");

  // Rejecting the TEAM entry: extra members just lose this team; a home
  // member who is entered with other teams too has his next team promoted to
  // home team instead of losing every team. Only drivers with no other team
  // are rejected outright.
  await prisma.teamMembership.deleteMany({ where: { teamId } });
  const home = await prisma.registration.findMany({
    where: { teamId, status: { in: ["PENDING", "APPROVED"] } },
    select: { id: true, _count: { select: { extraTeams: true } } },
  });
  for (const r of home) {
    if (r._count.extraTeams > 0) await leaveTeam(prisma, r.id, teamId);
  }
  await prisma.registration.updateMany({
    where: { teamId, status: { in: ["PENDING", "APPROVED"] } },
    data: { status: "REJECTED", approvedAt: null, approvedById: null },
  });

  revalidatePath(
    `/admin/leagues/${team.season.league.slug}/seasons/${team.seasonId}/roster`
  );
  revalidatePath(
    `/leagues/${team.season.league.slug}/seasons/${team.seasonId}/roster`
  );
}


/**
 * Admin undo for a driver's Pro/Am intro races: they count normally, in his
 * current class, again (and re-rank that class in those rounds).
 */
export async function clearIntroRacesAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const registrationId = String(formData.get("registrationId") ?? "");
  if (!registrationId) throw new Error("registrationId required");
  const reg = await prisma.registration.findUnique({
    where: { id: registrationId },
    select: { seasonId: true, season: { select: { league: { select: { slug: true } } } } },
  });
  if (!reg) throw new Error("Registration not found");
  await clearGuestRounds(prisma, reg.seasonId, registrationId);
  const slug = reg.season.league.slug;
  revalidatePath(`/admin/leagues/${slug}/seasons/${reg.seasonId}/roster/${registrationId}/edit`);
  revalidatePath(`/leagues/${slug}/seasons/${reg.seasonId}/standings`);
  revalidatePath(`/leagues/${slug}/seasons/${reg.seasonId}`, "layout");
}
