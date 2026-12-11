import { requireAdmin } from "@/lib/auth-helpers";
import { KNOWN_TEAM_VALUE_PREFIX, loadEarlierTeamNames } from "@/lib/league-team-names";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { clearIntroRacesAction, updateRegistration } from "@/lib/actions/admin-registrations";
import { loadGuestRounds } from "@/lib/proam-guest";
import { SubmitWithSpinner } from "@/components/SubmitWithSpinner";
import { teamSizeLimit } from "@/lib/team-limit";

export default async function EditRegistrationPage({
  params,
  searchParams,
}: {
  params: Promise<{
    slug: string;
    seasonId: string;
    registrationId: string;
  }>;
  searchParams: Promise<{ error?: string }>;
}) {
  await requireAdmin();
  const { slug, seasonId, registrationId } = await params;
  const { error } = await searchParams;

  const [registration, teams, classes, teamCountGroups] = await Promise.all([
    prisma.registration.findUnique({
      where: { id: registrationId },
      include: {
        user: true,
        season: { include: { league: true } },
        extraTeams: { select: { teamId: true, carClassId: true } },
      },
    }),
    prisma.team.findMany({
      where: { seasonId },
      orderBy: { name: "asc" },
    }),
    prisma.carClass.findMany({
      where: { seasonId },
      orderBy: { displayOrder: "asc" },
    }),
    // Per-team driver counts (PENDING + APPROVED, not excluded) so the team
    // dropdown can disable teams that are already at the cap.
    prisma.registration.groupBy({
      by: ["teamId"],
      where: {
        seasonId,
        teamId: { not: null },
        status: { in: ["PENDING", "APPROVED"] },
        excludedAt: null,
        retiredAt: null,
      },
      _count: true,
    }),
  ]);

  if (
    !registration ||
    registration.seasonId !== seasonId ||
    registration.season.league.slug !== slug
  ) {
    notFound();
  }
  const introRoundIds = registration.season.proAmEnabled
    ? ((await loadGuestRounds(prisma, seasonId))[registration.id] ?? [])
    : [];
  const introRounds = introRoundIds.length
    ? await prisma.round.findMany({
        where: { id: { in: introRoundIds } },
        select: { roundNumber: true },
        orderBy: { roundNumber: "asc" },
      })
    : [];

  const update = updateRegistration.bind(
    null,
    slug,
    seasonId,
    registrationId
  );

  const knownTeams = await loadEarlierTeamNames(
    prisma,
    registration.season.leagueId,
    seasonId,
  );

  // Per-team driver cap — used to disable full teams in the dropdown. The
  // registration's own team is never counted as full (the driver may stay).
  const teamLimit = teamSizeLimit({
    leagueSlug: registration.season.league.slug,
    teamMaxDrivers: registration.season.teamMaxDrivers,
  });
  const currentTeamId = registration.teamId;
  const teamCount = new Map(
    teamCountGroups.map((g) => [g.teamId, g._count] as const)
  );
  const teamIsFull = (teamId: string): boolean => {
    if (teamLimit == null) return false;
    const c = teamCount.get(teamId) ?? 0;
    return c - (teamId === currentTeamId ? 1 : 0) >= teamLimit;
  };

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/admin/leagues/${slug}/seasons/${seasonId}/roster`}
          className="text-sm text-zinc-400 hover:text-zinc-200"
        >
          ← Back to roster
        </Link>
        <h1 className="mt-2 text-2xl font-bold">
          Edit Registration —{" "}
          <span className="text-zinc-400">
            {registration.user.firstName} {registration.user.lastName}
          </span>
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          iRacing #{registration.user.iracingMemberId} •{" "}
          {registration.user.email ?? registration.user.name}
        </p>
      </div>

      {error && (
        <div className="max-w-xl rounded border border-red-800 bg-red-950 p-3 text-sm text-red-200">
          {error}
        </div>
      )}

      <form action={update} className="max-w-xl space-y-4">
        <label className="block">
          <span className="mb-1 block text-sm text-zinc-300">Status</span>
          <select
            name="status"
            defaultValue={registration.status}
            className="w-full rounded border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100"
          >
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
            <option value="WITHDRAWN">Withdrawn</option>
          </select>
        </label>
        {registration.status !== "APPROVED" && (
          <label className="flex items-start gap-2 text-xs text-amber-200">
            <input type="checkbox" name="overrideDiscord" className="mt-0.5" />
            <span>
              Approve even though the driver is not on the CAS Discord (e.g. DM cannot reach
              him, already invited in iRacing).
            </span>
          </label>
        )}

        <label className="block">
          <span className="mb-1 block text-sm text-zinc-300">Start number</span>
          <input
            name="startNumber"
            type="text"
            inputMode="numeric"
            pattern="\d{1,4}"
            maxLength={4}
            defaultValue={registration.startNumber ?? ""}
            placeholder="e.g. 42 or 05"
            className="w-full rounded border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100"
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-sm text-zinc-300">Team</span>
          <select
            name="teamId"
            defaultValue={registration.teamId ?? ""}
            className="w-full rounded border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100"
          >
            <option value="">No team / Independent</option>
            {teams.map((t) => {
              const full = teamIsFull(t.id);
              return (
                <option key={t.id} value={t.id} disabled={full}>
                  {t.name}
                  {full ? `  — full (${teamLimit} drivers)` : ""}
                </option>
              );
            })}
            {knownTeams.length > 0 && (
              <optgroup label="Teams from earlier seasons (created in this season on save)">
                {knownTeams.map((n) => (
                  <option key={`known-${n}`} value={`${KNOWN_TEAM_VALUE_PREFIX}${n}`}>
                    {n}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </label>

        {registration.season.teamRegistration && (
          <fieldset className="rounded border border-zinc-800 p-3">
            <legend className="px-1 text-sm text-zinc-300">
              Additional teams (driver races for several teams)
            </legend>
            <input type="hidden" name="extraTeamsOnForm" value="1" />
            <p className="mb-2 text-xs text-zinc-500">
              The Team above is the driver&apos;s home team. Tick every further
              team he is entered with and pick his class in that team. His
              approval, start number and iRating are shared.
            </p>
            <ul className="max-h-72 space-y-1 overflow-y-auto">
              {teams
                .filter((t) => t.id !== registration.teamId)
                .map((t) => {
                  const m = registration.extraTeams.find((x) => x.teamId === t.id);
                  return (
                    <li key={t.id} className="flex items-center gap-2 text-sm">
                      <label className="flex flex-1 items-center gap-2">
                        <input
                          type="checkbox"
                          name="extraTeamIds"
                          value={t.id}
                          defaultChecked={!!m}
                          className="h-4 w-4 accent-orange-500"
                        />
                        <span className="text-zinc-200">{t.name}</span>
                      </label>
                      {registration.season.isMulticlass && (
                        <select
                          name={`extraTeamClass:${t.id}`}
                          defaultValue={m?.carClassId ?? registration.carClassId ?? ""}
                          className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-100"
                        >
                          <option value="">— class —</option>
                          {classes.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.shortCode}
                            </option>
                          ))}
                        </select>
                      )}
                    </li>
                  );
                })}
            </ul>
          </fieldset>
        )}

        {registration.season.isMulticlass && (
          <label className="block">
            <span className="mb-1 block text-sm text-zinc-300">Class</span>
            <select
              name="carClassId"
              defaultValue={registration.carClassId ?? ""}
              className="w-full rounded border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100"
            >
              <option value="">— Not set —</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        )}

        {registration.season.proAmEnabled && (
          <label className="block">
            <span className="mb-1 block text-sm text-zinc-300">Pro/Am</span>
            <select
              name="proAmClass"
              defaultValue={registration.proAmClass ?? ""}
              className="w-full rounded border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100"
            >
              <option value="">— Not set —</option>
              <option value="PRO">Pro</option>
              <option value="AM">Am</option>
            </select>
            <span className="mt-1 block text-xs text-zinc-500">
              Set after a test race or based on previous league results.
              Races driven while “Not set” are introduction races: they count
              for the result but score no points, also after the class is set.
            </span>
          </label>
        )}

        <label className="block">
          <span className="mb-1 block text-sm text-zinc-300">Notes</span>
          <textarea
            name="notes"
            rows={3}
            defaultValue={registration.notes ?? ""}
            className="w-full rounded border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100"
          />
        </label>

        <div className="flex gap-2">
          <button
            type="submit"
            className="rounded bg-orange-500 px-4 py-2 text-sm font-medium text-zinc-950 hover:bg-orange-400"
          >
            Save changes
          </button>
          <Link
            href={`/admin/leagues/${slug}/seasons/${seasonId}/roster`}
            className="rounded border border-zinc-700 px-4 py-2 text-sm text-zinc-300 hover:bg-zinc-800"
          >
            Cancel
          </Link>
        </div>
      </form>

      {introRounds.length > 0 && (
        <div className="max-w-xl rounded border border-zinc-800 bg-zinc-900/50 p-3 text-sm">
          <p className="font-medium text-zinc-200">
            Introduction races (no points):{" "}
            {introRounds.map((r) => `R${r.roundNumber}`).join(", ")}
          </p>
          <p className="mt-0.5 text-xs text-zinc-500">
            Raced before the Pro/Am class was set. Reset only if these races
            should count after all: they are then scored in the current class,
            and the drivers behind him in that class lose a position.
          </p>
          <form action={clearIntroRacesAction} className="mt-2">
            <input type="hidden" name="registrationId" value={registration.id} />
            <SubmitWithSpinner
              label="Count these races normally"
              className="rounded border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800"
            />
          </form>
        </div>
      )}
    </div>
  );
}
