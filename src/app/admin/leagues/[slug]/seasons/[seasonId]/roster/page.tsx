import { mergeExtraMembers } from "@/lib/team-members";
import { requireAdmin } from "@/lib/auth-helpers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  approveRegistration,
  rejectRegistration,
  approveTeamRegistrations,
  rejectTeamRegistrations,
  promoteWaitlistRegistration,
  demoteToWaitlist,
  retireRegistration,
} from "@/lib/actions/admin-registrations";
import { getSeasonCapInfo, getWaitlist } from "@/lib/waitlist";
import RegistrationFlagSelect from "@/components/RegistrationFlagSelect";
import {
  CAS_DISCORD_INVITE,
  approvalBlock,
  casDiscordStates,
  type CasDiscordState,
} from "@/lib/cas-discord-member";
import RegistrationCarSelect from "@/components/RegistrationCarSelect";
import TeamManageModal from "@/components/TeamManageModal";
import {
  getLeagueIratingCategory,
  iratingCategoryShortLabel,
  getUserLiveIratingForLeague,
} from "@/lib/league-irating-category";
import ProAmOverrideSelect from "@/components/ProAmOverrideSelect";
import GdcToggle from "@/components/GdcToggle";
import EligibleRound1Toggle from "@/components/EligibleRound1Toggle";
import ApproveAnywayButton from "@/components/ApproveAnywayButton";
import RegistrationDeleteButton from "@/components/RegistrationDeleteButton";
import TableFilter from "@/components/TableFilter";
import { SortableTableEnhancer } from "@/components/SortableTableEnhancer";
import { SortableGroupedTableEnhancer } from "@/components/SortableGroupedTableEnhancer";
import { FilteredRosterButtons } from "@/components/FilteredRosterButtons";
import { DoubleScrollWrapper } from "@/components/DoubleScrollWrapper";
import DriverManageModal from "@/components/DriverManageModal";
import { SubmitWithSpinner } from "@/components/SubmitWithSpinner";
import {
  INVITE_REMINDER_AFTER_MS,
  loadInviteNotices,
  ROLE_ALREADY,
  ROLE_PRIOR,
  type InviteNoticeState,
} from "@/lib/iracing-invite-notice";

export default async function RosterPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; seasonId: string }>;
  searchParams: Promise<{ driver?: string; error?: string }>;
}) {
  await requireAdmin();
  const { slug, seasonId } = await params;
  const { driver: openDriverId, error: pageError } = await searchParams;
  const errorBanner = pageError ? (
    <div className="rounded border border-red-800 bg-red-950 p-3 text-sm text-red-200">
      {pageError}
    </div>
  ) : null;
  const season = await prisma.season.findUnique({
    where: { id: seasonId },
    include: { league: true },
  });
  if (!season || season.league.slug !== slug) notFound();

  // Per-league iRating category: SFL Cup uses Formula Car, every other
  // league uses Sports Car. The column resolves the right User.irating*
  // field accordingly so the SFL Cup roster doesn't show road numbers.
  const iratingCategoryLabel = iratingCategoryShortLabel(
    getLeagueIratingCategory(season.league.slug)
  );

  // Cars for this season — used to populate the inline dropdown so admins
  // can set each driver's car from the roster page.
  const seasonCars = await prisma.car.findMany({
    where: { seasonId },
    orderBy: [
      { carClass: { displayOrder: "asc" } },
      { displayOrder: "asc" },
      { name: "asc" },
    ],
    select: { id: true, name: true },
  });

  // A season whose "car classes" are really just the Pro/Am tiers (legacy
  // GT3 WCT). When that is the case the car-class "Class" column duplicates
  // the dedicated Pro/Am column and is hidden.
  const seasonCarClasses = await prisma.carClass.findMany({
    where: { seasonId },
    select: { shortCode: true },
  });
  const proAmShortCodes = new Set(["PRO", "AM"]);
  const proAmIsClass =
    seasonCarClasses.length > 0 &&
    seasonCarClasses.every((c) =>
      proAmShortCodes.has(c.shortCode.toUpperCase())
    );
  // Driver Class (Pro/Am) — shown and editable inline for Pro/Am seasons so
  // admins can set each driver's tier straight from the roster.
  const showProAmColumn = season.proAmEnabled || proAmIsClass;
  // Car Class — hidden when (a) the car classes are merely the Pro/Am
  // tiers (legacy GT3 WCT) or (b) the season is not multiclass at all
  // (SFL Cup, PCCD, TSS GT4, Combined Cup) so every row would just be
  // "—".
  const showClassColumn = season.isMulticlass && !proAmIsClass;
  // GDC (Gentleman Driver Class) — opt-in parallel class, toggled per driver.
  const showGdcColumn = season.gdcEnabled;
  // "Startberechtigt Round 1" (Eligible R1) — GT3 WCT only. Admin decides
  // whether a brand-new, unclassified driver may be offered a freed race slot
  // from the waiting list. Hidden for every other league.
  const showEligibleR1Column = season.league.slug === "cas-gt3-wct";
  const showFee =
    !!season.league.registrationFee && season.league.registrationFee > 0;

  if (season.teamRegistration) {
    const rawTeams = await prisma.team.findMany({
      where: { seasonId },
      orderBy: { createdAt: "asc" },
      include: {
        registrations: {
          // Withdrawn drivers leave the team entirely — never list them under
          // it (mirrors the public roster, which shows APPROVED/PENDING only).
          where: { isTeamManager: false, status: { not: "WITHDRAWN" } },
          include: { user: true, carClass: true, car: true },
          orderBy: { createdAt: "asc" },
        },
        extraMembers: {
          where: { registration: { isTeamManager: false, status: { not: "WITHDRAWN" } } },
          include: {
            carClass: true,
            car: true,
            registration: { include: { user: true, carClass: true, car: true } },
          },
          orderBy: { createdAt: "asc" },
        },
      },
    });
    // Drivers entered with a team as an EXTRA team (home team elsewhere) are
    // part of its roster too, with their class in THIS team.
    const teams = rawTeams.map((t) => ({
      ...t,
      registrations: mergeExtraMembers(t.registrations, t.extraMembers),
    }));
    const teamsWithRegs = teams.filter((t) => t.registrations.length > 0);
    // Non-driving team managers — separate list, no approval/fee/invitation
    // workflow applies to them. Source of truth is Team.managerUserId (one
    // manager may run several teams): one row per managed team.
    const managedTeams = teams.filter((t) => t.managerUserId);
    const managerUsers = await prisma.user.findMany({
      where: { id: { in: managedTeams.map((t) => t.managerUserId!) } },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        iracingMemberId: true,
      },
    });
    const managerById = new Map(managerUsers.map((u) => [u.id, u]));
    const managerRows = managedTeams.map((t) => ({
      teamId: t.id,
      teamName: t.name,
      user: managerById.get(t.managerUserId!) ?? null,
    }));
    const driverTotal = teamsWithRegs.reduce(
      (s, t) => s + t.registrations.length,
      0
    );
    const pendingTotal = teamsWithRegs.reduce(
      (s, t) =>
        s + t.registrations.filter((r) => r.status === "PENDING").length,
      0
    );
    const inviteNotices = await loadInviteNotices(
      teamsWithRegs.flatMap((t) => t.registrations.map((r) => r.id))
    );
    const discordStates = await casDiscordStates(
      teamsWithRegs.flatMap((t) => t.registrations.map((r) => r.userId)),
      season.league.discordGuildId
    );
    const fmtDate = (d: Date) =>
      d.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });

    return (
      <div className="space-y-6">
        {errorBanner}
        <div>
          <Link
            href={`/admin/leagues/${slug}/seasons/${seasonId}`}
            className="text-sm text-zinc-400 hover:text-zinc-200"
          >
            ← {season.name} {season.year}
          </Link>
          <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold">Team roster</h1>
              <p className="mt-1 text-sm text-zinc-400">
                {teamsWithRegs.length} team
                {teamsWithRegs.length === 1 ? "" : "s"}
                {" · "}
                {driverTotal} driver{driverTotal === 1 ? "" : "s"}
                {pendingTotal > 0 && (
                  <span className="ml-2 rounded bg-amber-900 px-2 py-0.5 text-xs text-amber-200">
                    {pendingTotal} pending
                  </span>
                )}
              </p>
            </div>
            <RosterExportButtons slug={slug} seasonId={seasonId} />
          </div>
        </div>

        {teamsWithRegs.length === 0 ? (
          <p className="rounded border border-zinc-800 bg-zinc-900 p-4 text-sm text-zinc-400">
            No teams registered yet.
          </p>
        ) : (
          <>
            <SortableGroupedTableEnhancer tableId="teamRosterTable" />
            <DoubleScrollWrapper>
              <table id="teamRosterTable" className="w-max min-w-full text-sm freeze-driver-col">
              <thead className="bg-zinc-900 text-left align-bottom text-zinc-400">
                <tr>
                  <th data-col="registered" className="px-3 py-3 whitespace-nowrap w-28">Registered</th>
                  <th data-col="team" className="px-3 py-3 min-w-[10rem]">Team</th>
                  <th data-col="name" className="px-3 py-3 driver-col whitespace-nowrap">Driver</th>
                  <th data-col="class" className="px-2 py-3 whitespace-nowrap">Class</th>
                  <th data-col="car" className="px-3 py-3 min-w-[14rem]">Car</th>
                  <th data-col="irid" className="px-2 py-3 whitespace-nowrap">iRacing ID</th>
                  <th data-col="irating" className="px-2 py-3 whitespace-nowrap">iRating</th>
                  <th data-col="invsent" className="px-2 py-3 whitespace-nowrap">
                    <div className="text-[10px] uppercase tracking-wide text-zinc-500">
                      iRacing
                    </div>
                    Invite
                  </th>
                  <th data-col="invaccepted" className="px-2 py-3 whitespace-nowrap">
                    <div className="text-[10px] uppercase tracking-wide text-zinc-500">
                      iRacing
                    </div>
                    Accepted
                  </th>
                  <th data-col="status" className="px-2 py-3 whitespace-nowrap">Status</th>
                </tr>
              </thead>
              <tbody>
                {teamsWithRegs.flatMap((team) =>
                  team.registrations.map((reg, ri) => (
                    <tr
                      key={reg.id}
                      data-group={team.id}
                      data-r-registered={team.createdAt.toISOString().slice(0, 10)}
                      data-r-team={team.name}
                      data-r-name={`${reg.user.firstName ?? ""} ${reg.user.lastName ?? ""}`.trim()}
                      data-r-class={reg.carClass?.name ?? ""}
                      data-r-car={reg.car?.name ?? ""}
                      data-r-irid={reg.user.iracingMemberId ?? ""}
                      data-r-irating={reg.iRating != null ? String(reg.iRating) : ""}
                      data-r-invsent={reg.iracingInvitationSent === "YES" ? "Sent" : "Not sent"}
                      data-r-invaccepted={reg.iracingInvitationAccepted === "YES" ? "Accepted" : "Not accepted"}
                      data-r-status={reg.status}
                      className={`hover:bg-zinc-900 ${ri === 0 ? "team-leader-row cw-group-start" : "cw-group-cont"}`}
                    >
                      <td className="px-3 py-3 align-top text-zinc-400 whitespace-nowrap">
                        <div className="cw-group-cell">{fmtDate(team.createdAt)}</div>
                      </td>
                      <td className="px-3 py-3 align-top">
                        <div className="cw-group-cell space-y-1.5">
                          <div className="font-semibold text-zinc-100">
                            {team.name}
                          </div>
                          <TeamManageModal teamId={team.id} />
                          {team.registrations.some(
                            (rr) => rr.status === "PENDING"
                          ) && (
                            <div className="flex flex-wrap gap-1.5">
                              <form action={approveTeamRegistrations}>
                                <input
                                  type="hidden"
                                  name="teamId"
                                  value={team.id}
                                />
                                <button
                                  type="submit"
                                  className="rounded bg-emerald-600 px-2 py-0.5 text-xs font-medium text-zinc-50 hover:bg-emerald-500"
                                >
                                  Approve team
                                </button>
                              </form>
                              <form action={rejectTeamRegistrations}>
                                <input
                                  type="hidden"
                                  name="teamId"
                                  value={team.id}
                                />
                                <button
                                  type="submit"
                                  className="rounded border border-red-800 bg-red-950/40 px-2 py-0.5 text-xs text-red-300 hover:bg-red-900/60"
                                >
                                  Reject team
                                </button>
                              </form>
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3 driver-col whitespace-nowrap">
                        <div className={`font-medium ${reg.retiredAt ? "text-zinc-500 line-through decoration-red-500/60" : ""}`}>
                          {reg.user.iracingMemberId ? (
                            <Link
                              href={`/drivers/${reg.user.iracingMemberId}`}
                              className="hover:text-orange-400"
                            >
                              {reg.user.firstName} {reg.user.lastName}
                            </Link>
                          ) : (
                            <>{reg.user.firstName} {reg.user.lastName}</>
                          )}
                          {reg.userId === team.leaderUserId && (
                            <span
                              className="ml-1 text-amber-400"
                              title="Team leader"
                            >
                              ★
                            </span>
                          )}
                          {reg.isExtraMember && (
                            <span
                              className="ml-2 rounded bg-sky-950 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-sky-300"
                              title="Also entered with another team this season"
                            >
                              Multi-team
                            </span>
                          )}
                          <DiscordBadge state={discordStates.get(reg.userId)} />
                          {reg.retiredAt && (
                            <span className="ml-2 rounded bg-amber-950 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-amber-300 no-underline">
                              Retired
                            </span>
                          )}
                        </div>
                        <DriverManageModal
                          driverName={`${reg.user.firstName ?? ""} ${reg.user.lastName ?? ""}`.trim()}
                          // A multi-team driver has several rows: home team only.
                          defaultOpen={reg.id === openDriverId && !reg.isExtraMember}
                        >
                          <DriverPanel
                            reg={reg}
                            subtitle={`${team.name}${reg.user.email ? ` · ${reg.user.email}` : ""}`}
                            showFee={showFee}
                            capEnabled={false}
                            notice={inviteNotices.get(reg.id)}
                            discord={discordStates.get(reg.userId)}
                            editHref={`/admin/leagues/${slug}/seasons/${seasonId}/roster/${reg.id}/edit`}
                          />
                        </DriverManageModal>
                        {reg.status === "APPROVED" && (
                          <div className="mt-1">
                            {reg.retiredAt != null ? (
                              <form action={retireRegistration.bind(null, reg.id, false)}>
                                <button
                                  type="submit"
                                  className="rounded border border-amber-800 bg-amber-950/40 px-1.5 py-0.5 text-[10px] text-amber-200 hover:bg-amber-900/60"
                                  title="Bring this driver back into the season"
                                >
                                  ↩ Un-retire
                                </button>
                              </form>
                            ) : (
                              <form action={retireRegistration.bind(null, reg.id, true)}>
                                <button
                                  type="submit"
                                  className="rounded border border-zinc-700 px-1.5 py-0.5 text-[10px] text-zinc-400 hover:bg-zinc-800"
                                  title="Retire from the season: keeps points & position, frees the team slot"
                                >
                                  Retire
                                </button>
                              </form>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-2 py-3 text-zinc-400 whitespace-nowrap">
                        {reg.carClass?.name ?? "—"}
                      </td>
                      <td className="px-3 py-3">
                        <RegistrationCarSelect
                          registrationId={reg.id}
                          currentCarId={reg.carId}
                          cars={seasonCars}
                          teamId={reg.isExtraMember ? team.id : undefined}
                        />
                      </td>
                      <td className="px-2 py-3 text-zinc-400 whitespace-nowrap tabular-nums">
                        {reg.user.iracingMemberId ?? "—"}
                      </td>
                      <td className="px-2 py-3 text-zinc-400 whitespace-nowrap tabular-nums">{reg.iRating ?? "—"}</td>
                      <td className="px-2 py-3">
                        <RegistrationFlagSelect
                          registrationId={reg.id}
                          field="iracingInvitationSent"
                          value={reg.iracingInvitationSent}
                        />
                        <InviteNoticeWarning notice={inviteNotices.get(reg.id)} />
                      </td>
                      <td className="px-2 py-3">
                        <RegistrationFlagSelect
                          registrationId={reg.id}
                          field="iracingInvitationAccepted"
                          value={reg.iracingInvitationAccepted}
                        />
                        <AutoAcceptedNote
                          notice={inviteNotices.get(reg.id)}
                          accepted={reg.iracingInvitationAccepted}
                        />
                      </td>
                      <td className="px-2 py-3 text-xs whitespace-nowrap">
                        <span
                          className={
                            reg.status === "APPROVED"
                              ? "rounded bg-emerald-900/40 px-2 py-0.5 text-emerald-200"
                              : reg.status === "PENDING"
                              ? "rounded bg-amber-900/40 px-2 py-0.5 text-amber-200"
                              : "rounded bg-zinc-800 px-2 py-0.5 text-zinc-400"
                          }
                        >
                          {reg.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              </table>
            </DoubleScrollWrapper>
          </>
        )}

        {managerRows.length > 0 && (
          <div className="space-y-2">
            <h2 className="font-display text-sm font-semibold uppercase tracking-widest text-zinc-500">
              Team managers (not driving)
            </h2>
            <p className="text-xs text-zinc-500">
              Auto-approved, no starting fee, no iRacing invitation. They can
              manage their team&apos;s lineup and Teamchef. One manager can run
              several teams.
            </p>
            <div className="overflow-x-auto rounded border border-zinc-800">
              <table className="w-full text-sm">
                <thead className="bg-zinc-900 text-left text-zinc-400">
                  <tr>
                    <th className="px-3 py-2">Manager</th>
                    <th className="px-3 py-2">Team</th>
                    <th className="px-3 py-2">iRacing ID</th>
                    <th className="px-3 py-2">Email</th>
                  </tr>
                </thead>
                <tbody>
                  {managerRows.map((row) => (
                    <tr
                      key={row.teamId}
                      className="border-t border-zinc-800 hover:bg-zinc-900"
                    >
                      <td className="px-3 py-2 font-medium">
                        {row.user
                          ? `${row.user.firstName ?? ""} ${row.user.lastName ?? ""}`.trim()
                          : "—"}
                        <span
                          className="ml-1 text-cyan-400"
                          title="Team manager (not driving)"
                        >
                          ◆
                        </span>
                      </td>
                      <td className="px-3 py-2 text-zinc-400">{row.teamName}</td>
                      <td className="px-3 py-2 text-zinc-400 tabular-nums">
                        {row.user?.iracingMemberId ?? "—"}
                      </td>
                      <td className="px-3 py-2 text-zinc-400">
                        {row.user?.email ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    );
  }


  const registrations = await prisma.registration.findMany({
    where: { seasonId },
    include: {
      user: true,
      team: true,
      carClass: true,
      car: true,
    },
    orderBy: [{ status: "asc" }, { createdAt: "asc" }],
  });

  const pendingCount = registrations.filter(
    (r) => r.status === "PENDING"
  ).length;
  const inviteNotices = await loadInviteNotices(registrations.map((r) => r.id));
  const discordStates = await casDiscordStates(
    registrations.map((r) => r.userId),
    season.league.discordGuildId
  );

  // Waiting list (only active when the season has a maxDrivers cap).
  const retiredCount = registrations.filter(
    (r) => r.status === "APPROVED" && r.retiredAt != null
  ).length;
  const capInfo = await getSeasonCapInfo(seasonId);
  const waitlist = capInfo.enabled ? await getWaitlist(seasonId) : [];
  const fmtDateTime = (d: Date) =>
    d.toLocaleString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  return (
    <div className="space-y-6">
      {errorBanner}
      <div>
        <Link
          href={`/admin/leagues/${slug}/seasons/${seasonId}`}
          className="text-sm text-zinc-400 hover:text-zinc-200"
        >
          ← {season.name} {season.year}
        </Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Roster</h1>
            <p className="mt-1 text-sm text-zinc-400">
              {registrations.length} registration
              {registrations.length === 1 ? "" : "s"}
              {pendingCount > 0 && (
                <span className="ml-2 rounded bg-amber-900 px-2 py-0.5 text-xs text-amber-200">
                  {pendingCount} pending
                </span>
              )}
              {capInfo.enabled && (
                <span
                  className={`ml-2 rounded px-2 py-0.5 text-xs ${
                    capInfo.openSeats <= 0
                      ? "bg-red-900/50 text-red-200"
                      : "bg-zinc-800 text-zinc-300"
                  }`}
                  title="Confirmed grid drivers vs. the season's maxDrivers cap"
                >
                  {capInfo.confirmed}/{capInfo.cap} grid
                </span>
              )}
              {retiredCount > 0 && (
                <span
                  className="ml-2 rounded bg-zinc-800 px-2 py-0.5 text-xs text-zinc-300"
                  title="Retired drivers keep their results but do not hold a grid seat"
                >
                  {retiredCount} retired (no seat)
                </span>
              )}
              {capInfo.enabled && capInfo.waitlistCount > 0 && (
                <span className="ml-2 rounded bg-cyan-900/40 px-2 py-0.5 text-xs text-cyan-200">
                  {capInfo.waitlistCount} on waiting list
                </span>
              )}
            </p>
          </div>
          <FilteredRosterButtons
            tableId="rosterTable"
            filenameBase={`roster-${slug}-${season.name.replace(/\s+/g, "-")}-${season.year}`}
            extraColumns={[{ label: "Email", attr: "data-email" }]}
          />
        </div>
      </div>

      <TableFilter tableId="rosterTable" placeholder="Filter drivers by name, iRacing ID, team, car…" />
      <SortableTableEnhancer tableId="rosterTable" />

      {/*
        Freeze the first column (Driver) so it stays visible when the
        table scrolls horizontally. position:sticky needs an opaque
        background per cell (the thead's bg-zinc-900 doesn't paint
        behind the sticky cell at the scroll boundary), so we set
        explicit backgrounds here:
          - header first cell: zinc-900 (matches the thead)
          - body first cell:   zinc-950 (matches the page bg)
          - body first cell on row hover: zinc-900 (matches the row's
            hover:bg-zinc-900). Done in CSS instead of group-hover so
            we don't have to touch every <tr>.
        The injected filter row from SortableTableEnhancer lives in
        the <thead> too, so its first <th> picks up the same rule.
      */}
      <style>{`
        #rosterTable thead th:first-child,
        #rosterTable tbody td:first-child {
          position: sticky;
          left: 0;
        }
        #rosterTable thead th:first-child {
          background-color: rgb(24 24 27);  /* zinc-900 */
          z-index: 2;
        }
        #rosterTable tbody td:first-child {
          background-color: rgb(9 9 11);    /* zinc-950 */
          z-index: 1;
        }
        #rosterTable tbody tr:hover td:first-child {
          background-color: rgb(24 24 27);  /* zinc-900 — matches row hover */
        }
        /* Print / Save-as-PDF mode: hide UI chrome, switch to a clean
           light-theme table so the output is print-friendly. Rows that
           are already filtered out keep their display:none, so the PDF
           contains only the visible rows. */
        @media print {
          @page { size: A4 landscape; margin: 10mm; }
          html, body { background: white !important; color: #111 !important; }
          .no-print, nav, header { display: none !important; }
          /* Hide the SortableTableEnhancer's filter row + sort
             indicators — they're UI affordances, not data. */
          #rosterTable tr.cw-filter-row { display: none !important; }
          #rosterTable .cw-sort-ind { display: none !important; }
          /* Light-theme table. */
          #rosterTable, #rosterTable thead, #rosterTable tbody,
          #rosterTable tr, #rosterTable th, #rosterTable td {
            background: white !important;
            color: #111 !important;
            border-color: #ddd !important;
          }
          #rosterTable thead th:first-child,
          #rosterTable tbody td:first-child,
          #rosterTable tbody tr:hover td:first-child {
            background: white !important;
            position: static !important;
          }
        }
      `}</style>

      <DoubleScrollWrapper>
        <table id="rosterTable" className="w-max min-w-full text-sm">
          <thead className="bg-zinc-900 text-left align-bottom text-zinc-400">
            <tr>
              <th data-col="name" className="px-4 py-3 driver-col">Driver</th>
              <th data-col="irid" className="px-2 py-3 whitespace-nowrap">iR ID</th>
              <th data-col="irating" className="px-2 py-3 whitespace-nowrap" title={`${iratingCategoryLabel} iRating (live synced, falls back to registration value)`}>iRating</th>
              <th data-col="num" className="px-2 py-3">#</th>
              <th data-col="team" className="px-3 py-3">Team</th>
              {showClassColumn && (
                <th data-col="class" className="px-2 py-3">Class</th>
              )}
              <th data-col="car" className="px-4 py-3 min-w-[15rem]">Car</th>
              {showProAmColumn && <th data-col="proam" className="px-2 py-3">Pro/Am</th>}
              {showGdcColumn && <th data-col="gdc" className="px-2 py-3">GDC</th>}
              {showEligibleR1Column && (
                <th
                  data-col="eligibler1"
                  className="px-2 py-3 whitespace-nowrap"
                  title="Startberechtigt Round 1 — waiting-list drivers are only offered a freed race slot when this is set"
                >
                  Eligible R1
                </th>
              )}
              <th data-col="status" className="px-2 py-3">Status</th>
              {showFee && (
              <th data-col="fee" className="px-2 py-3">Fee</th>
              )}
              <th data-col="invsent" className="px-2 py-3">
                <div className="text-[10px] uppercase tracking-wide text-zinc-500">iRacing</div>
                Invite
              </th>
              <th data-col="invaccepted" className="px-2 py-3">
                <div className="text-[10px] uppercase tracking-wide text-zinc-500">iRacing</div>
                Accepted
              </th>
              <th className="px-3 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {registrations.map((r) => (
              <tr
                key={r.id}
                data-filter={[
                  r.user.firstName,
                  r.user.lastName,
                  r.user.name,
                  r.user.iracingMemberId,
                  getUserLiveIratingForLeague(r.user, season.league.slug),
                  r.iRating,
                  r.user.email,
                  r.startNumber,
                  r.team?.name,
                  r.carClass?.name,
                  r.car?.name,
                  r.proAmClass,
                  r.status,
                ]
                  .filter((x) => x != null && x !== "")
                  .join(" ")
                  .toLowerCase()}
                // Per-column sort / filter / CSV-export keys for
                // SortableTableEnhancer + FilteredRosterButtons. Stored
                // in display form (mixed case, friendly enum labels) —
                // the enhancer lowercases both sides at compare time so
                // the filter is still case-insensitive.
                data-r-name={`${r.user.firstName ?? ""} ${r.user.lastName ?? ""}`.trim()}
                data-r-irid={r.user.iracingMemberId ?? ""}
                data-r-irating={getUserLiveIratingForLeague(r.user, season.league.slug) ?? r.iRating ?? ""}
                data-r-num={r.startNumber ?? ""}
                data-r-team={r.team?.name ?? ""}
                data-r-class={r.carClass?.name ?? ""}
                data-r-car={r.car?.name ?? ""}
                data-r-proam={r.proAmClass ?? ""}
                data-r-gdc={r.inGdc ? "GDC" : ""}
                data-r-eligibler1={r.eligibleRound1 ? "Eligible" : "Not eligible"}
                data-r-status={r.status}
                data-r-fee={r.startingFeePaid === "YES" ? "Paid" : r.startingFeePaid === "FREE" ? "Free" : r.startingFeePaid === "NO" ? "Not paid" : "Pending"}
                data-r-invsent={r.iracingInvitationSent === "YES" ? "Sent" : r.iracingInvitationSent === "NO" ? "Not sent" : "Pending"}
                data-r-invaccepted={r.iracingInvitationAccepted === "YES" ? "Accepted" : r.iracingInvitationAccepted === "NO" ? "Not accepted" : "Pending"}
                data-email={r.user.email ?? ""}
                className="border-t border-zinc-800 hover:bg-zinc-900"
              >
                <td className="px-4 py-3 driver-col">
                  <div className={`font-medium ${r.retiredAt ? "text-zinc-500 line-through decoration-red-500/60" : ""}`}>
                    {r.user.iracingMemberId ? (
                      <Link
                        href={`/drivers/${r.user.iracingMemberId}`}
                        className="hover:text-orange-400"
                      >
                        {r.user.firstName} {r.user.lastName}
                      </Link>
                    ) : (
                      <>{r.user.firstName} {r.user.lastName}</>
                    )}
                    <DiscordBadge state={discordStates.get(r.userId)} />
                    {r.retiredAt && (
                      <span className="ml-2 rounded bg-amber-950 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-amber-300 no-underline">
                        Retired
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-zinc-500">
                    {r.user.email ?? r.user.name}
                  </div>
                  <DriverManageModal
                    driverName={`${r.user.firstName ?? ""} ${r.user.lastName ?? ""}`.trim()}
                    defaultOpen={r.id === openDriverId}
                  >
                    <DriverPanel
                      reg={r}
                      subtitle={[r.user.email ?? r.user.name, r.user.iracingMemberId && `iRacing ${r.user.iracingMemberId}`, r.startNumber && `#${r.startNumber}`]
                        .filter(Boolean)
                        .join(" · ")}
                      showFee={showFee}
                      capEnabled={capInfo.enabled}
                      notice={inviteNotices.get(r.id)}
                      discord={discordStates.get(r.userId)}
                      editHref={`/admin/leagues/${slug}/seasons/${seasonId}/roster/${r.id}/edit`}
                    />
                  </DriverManageModal>
                </td>
                <td className="px-2 py-3 text-zinc-400 whitespace-nowrap tabular-nums">
                  {r.user.iracingMemberId ?? "—"}
                </td>
                <td className="px-2 py-3 text-zinc-400 whitespace-nowrap tabular-nums">
                  {getUserLiveIratingForLeague(r.user, season.league.slug) ?? r.iRating ?? "—"}
                </td>
                <td className="px-2 py-3 text-zinc-400 tabular-nums">
                  {r.startNumber ?? "—"}
                </td>
                <td className="px-3 py-3 text-zinc-400">
                  {r.team?.name ?? "—"}
                </td>
                {showClassColumn && (
                  <td className="px-2 py-3 text-zinc-400">
                    {r.carClass?.name ?? "—"}
                  </td>
                )}
                <td className="px-4 py-3 min-w-[15rem]">
                  <RegistrationCarSelect
                    registrationId={r.id}
                    currentCarId={r.carId}
                    cars={seasonCars}
                  />
                </td>
                {showProAmColumn && (
                  <td className="px-2 py-3">
                    <ProAmOverrideSelect
                      registrationId={r.id}
                      value={r.proAmClass}
                    />
                  </td>
                )}
                {showGdcColumn && (
                  <td className="px-2 py-3">
                    <GdcToggle registrationId={r.id} value={r.inGdc} />
                  </td>
                )}
                {showEligibleR1Column && (
                  <td className="px-2 py-3">
                    <EligibleRound1Toggle
                      registrationId={r.id}
                      value={r.eligibleRound1}
                    />
                  </td>
                )}
                <td className="px-4 py-3">
                  <StatusBadge status={r.status} />
                  {r.waitlistedAt != null && (
                    <span
                      className="mt-1 block rounded bg-cyan-900/40 px-2 py-0.5 text-[10px] uppercase tracking-wide text-cyan-200"
                      title="On the waiting list — not a confirmed grid driver"
                    >
                      Waiting list
                    </span>
                  )}
                </td>
                {showFee && (
                <td className="px-4 py-3">
                  <RegistrationFlagSelect
                    registrationId={r.id}
                    field="startingFeePaid"
                    value={r.startingFeePaid}
                  />
                </td>
                )}
                <td className="px-4 py-3">
                  <RegistrationFlagSelect
                    registrationId={r.id}
                    field="iracingInvitationSent"
                    value={r.iracingInvitationSent}
                  />
                  <InviteNoticeWarning notice={inviteNotices.get(r.id)} />
                </td>
                <td className="px-4 py-3">
                  <RegistrationFlagSelect
                    registrationId={r.id}
                    field="iracingInvitationAccepted"
                    value={r.iracingInvitationAccepted}
                  />
                  <AutoAcceptedNote
                    notice={inviteNotices.get(r.id)}
                    accepted={r.iracingInvitationAccepted}
                  />
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex justify-end gap-2">
                    <RegistrationActions
                      reg={r}
                      discord={discordStates.get(r.userId)}
                      capEnabled={capInfo.enabled}
                      editHref={`/admin/leagues/${slug}/seasons/${seasonId}/roster/${r.id}/edit`}
                    />
                  </div>
                </td>
              </tr>
            ))}
            {registrations.length === 0 && (
              <tr>
                <td
                  colSpan={14}
                  className="px-4 py-6 text-center text-zinc-500"
                >
                  No registrations yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </DoubleScrollWrapper>

      {capInfo.enabled && (
        <div className="space-y-2">
          <h2 className="font-display text-sm font-semibold uppercase tracking-widest text-zinc-500">
            Waiting list
          </h2>
          <p className="text-xs text-zinc-500">
            Approved drivers over the {capInfo.cap}-seat cap, in registration
            order (first registered is next in line). When a confirmed driver
            declines a race, the top waiting-list driver is automatically offered
            that round and DM&apos;d on Discord. Permanent withdrawals promote the
            next driver into a season seat.
          </p>
          {waitlist.length === 0 ? (
            <p className="rounded border border-zinc-800 bg-zinc-900 p-3 text-sm text-zinc-400">
              No drivers on the waiting list — {capInfo.openSeats} seat
              {capInfo.openSeats === 1 ? "" : "s"} still open.
            </p>
          ) : (
            <div className="overflow-x-auto rounded border border-zinc-800">
              <table className="w-full text-sm">
                <thead className="bg-zinc-900 text-left text-zinc-400">
                  <tr>
                    <th className="px-3 py-2 w-12">#</th>
                    <th className="px-3 py-2">Driver</th>
                    <th className="px-3 py-2">Start #</th>
                    <th className="px-3 py-2">iRacing ID</th>
                    <th className="px-3 py-2">Team</th>
                    {showClassColumn && <th className="px-3 py-2">Class</th>}
                    {showProAmColumn && <th className="px-3 py-2">Pro/Am</th>}
                    <th className="px-3 py-2">Car</th>
                    <th className="px-3 py-2">Registered</th>
                    <th className="px-3 py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {waitlist.map((w) => {
                    const wr = registrations.find((r) => r.id === w.registrationId);
                    return (
                    <tr
                      key={w.registrationId}
                      className="border-t border-zinc-800 hover:bg-zinc-900/60"
                    >
                      <td className="px-3 py-2 tabular-nums text-cyan-300">
                        {w.position}
                      </td>
                      <td className="px-3 py-2 font-medium text-zinc-100">
                        {w.name ?? "—"}
                        {w.accountName && (
                          <div className="text-xs font-normal text-zinc-500">
                            Discord: {w.accountName}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2 text-zinc-400">{wr?.startNumber ?? "—"}</td>
                      <td className="px-3 py-2 text-zinc-400">{wr?.user.iracingMemberId ?? "—"}</td>
                      <td className="px-3 py-2 text-zinc-400">{wr?.team?.name ?? "Independent"}</td>
                      {showClassColumn && <td className="px-3 py-2 text-zinc-400">{wr?.carClass?.name ?? "—"}</td>}
                      {showProAmColumn && (
                        <td className={`px-3 py-2 ${wr?.proAmClass ? "text-zinc-400" : "text-amber-300"}`}>
                          {wr?.proAmClass ?? "not rated"}
                        </td>
                      )}
                      <td className="px-3 py-2 text-zinc-400">{wr?.car?.name ?? "—"}</td>
                      <td className="px-3 py-2 text-zinc-400 tabular-nums">
                        {fmtDateTime(w.registeredAt)}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <form
                          action={promoteWaitlistRegistration.bind(
                            null,
                            w.registrationId
                          )}
                          className="inline"
                        >
                          <button
                            type="submit"
                            className="rounded border border-cyan-800 bg-cyan-950/40 px-2 py-1 text-xs text-cyan-200 hover:bg-cyan-900/60"
                            title="Promote into a confirmed grid seat and DM the driver"
                          >
                            ↑ Promote to grid
                          </button>
                        </form>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

type RosterRegistration = {
  id: string;
  status: string;
  waitlistedAt: Date | null;
  retiredAt: Date | null;
  startingFeePaid: "PENDING" | "YES" | "NO" | "FREE";
  iracingInvitationSent: "PENDING" | "YES" | "NO" | "FREE";
  iracingInvitationAccepted: "PENDING" | "YES" | "NO" | "FREE";
  user: { firstName: string | null; lastName: string | null };
};

/** Next to the driver's name: is he on the CAS Discord (a must, 2026-12-10)? */
function DiscordBadge({ state }: { state: CasDiscordState | undefined }) {
  if (state === "not-member")
    return (
      <span
        className="ml-2 rounded bg-red-950 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-red-300"
        title={`Not on the CAS Discord. Send him ${CAS_DISCORD_INVITE}; approval is blocked until he joins.`}
      >
        Not on Discord
      </span>
    );
  if (state === "no-discord")
    return (
      <span
        className="ml-2 rounded bg-red-950 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-red-300"
        title={`No Discord account linked in CLS (entered by his team leader?). He must join ${CAS_DISCORD_INVITE} and log in to CLS with Discord once; approval is blocked until then.`}
      >
        No Discord linked
      </span>
    );
  return null;
}

/** Approve / reject / grid / retire / edit / delete, for one registration. */
function RegistrationActions({
  reg: r,
  capEnabled,
  editHref,
  discord,
}: {
  reg: RosterRegistration;
  capEnabled: boolean;
  editHref: string;
  discord?: CasDiscordState;
}) {
  const block = discord ? approvalBlock(discord) : null;
  return (
    <>
      {r.status === "PENDING" && (
        <>
          {block ? (
            <ApproveAnywayButton
              registrationId={r.id}
              driverName={`${r.user.firstName ?? ""} ${r.user.lastName ?? ""}`.trim() || "this driver"}
              reason={block}
            />
          ) : (
            <form action={approveRegistration.bind(null, r.id)}>
              <SubmitWithSpinner
                label="Approve"
                className="rounded bg-emerald-600 px-2 py-1 text-xs font-medium text-white hover:bg-emerald-500"
              />
            </form>
          )}
          <form action={rejectRegistration.bind(null, r.id)}>
            <SubmitWithSpinner
              label="Reject"
              className="rounded bg-zinc-700 px-2 py-1 text-xs text-zinc-200 hover:bg-zinc-600"
            />
          </form>
        </>
      )}
      {capEnabled && r.status === "APPROVED" && (
        r.waitlistedAt != null ? (
          <form action={promoteWaitlistRegistration.bind(null, r.id)} title="Move into a confirmed grid seat and DM the driver">
            <SubmitWithSpinner
              label="↑ Grid"
              className="rounded border border-cyan-800 bg-cyan-950/40 px-2 py-1 text-xs text-cyan-200 hover:bg-cyan-900/60"
            />
          </form>
        ) : (
          <form action={demoteToWaitlist.bind(null, r.id)} title="Move this driver onto the waiting list">
            <SubmitWithSpinner
              label="↓ Waitlist"
              className="rounded border border-zinc-700 px-2 py-1 text-xs text-zinc-300 hover:bg-zinc-800"
            />
          </form>
        )
      )}
      {r.status === "APPROVED" && (
        r.retiredAt != null ? (
          <form action={retireRegistration.bind(null, r.id, false)} title="Bring this driver back: reclaims a grid seat if the cap allows">
            <SubmitWithSpinner
              label="↩ Un-retire"
              className="rounded border border-amber-800 bg-amber-950/40 px-2 py-1 text-xs text-amber-200 hover:bg-amber-900/60"
            />
          </form>
        ) : (
          <form action={retireRegistration.bind(null, r.id, true)} title="Retire from the season: keeps points & position, frees the grid seat, promotes the next waiting-list driver">
            <SubmitWithSpinner
              label="Retire"
              className="rounded border border-zinc-700 px-2 py-1 text-xs text-zinc-300 hover:bg-zinc-800"
            />
          </form>
        )
      )}
      <Link
        href={editHref}
        className="rounded border border-zinc-700 px-2 py-1 text-xs text-zinc-300 hover:bg-zinc-800"
      >
        Edit
      </Link>
      <RegistrationDeleteButton
        registrationId={r.id}
        driverName={`${r.user.firstName} ${r.user.lastName}`}
      />
    </>
  );
}

/** All admin controls for one driver, shown in the Manage popup. */
function DriverPanel({
  reg,
  subtitle,
  showFee,
  capEnabled,
  notice,
  editHref,
  discord,
}: {
  reg: RosterRegistration;
  subtitle: string;
  showFee: boolean;
  capEnabled: boolean;
  notice: InviteNoticeState | undefined;
  editHref: string;
  discord?: CasDiscordState;
}) {
  const row = "flex items-center justify-between gap-3 border-t border-zinc-800 py-2.5";
  return (
    <div className="text-sm">
      <p className="mb-3 break-all text-xs text-zinc-500">{subtitle}</p>
      <div className={row}>
        <span className="text-zinc-400">Status</span>
        <span className="text-right">
          <StatusBadge status={reg.status} />
          {reg.waitlistedAt != null && (
            <span className="ml-1 rounded bg-cyan-900/40 px-2 py-0.5 text-xs text-cyan-200">
              Waiting list
            </span>
          )}
        </span>
      </div>
      {showFee && (
        <div className={row}>
          <span className="text-zinc-400">Fee</span>
          <RegistrationFlagSelect
            registrationId={reg.id}
            field="startingFeePaid"
            value={reg.startingFeePaid}
          />
        </div>
      )}
      <div className={row}>
        <span className="text-zinc-400">iRacing invite</span>
        <RegistrationFlagSelect
          registrationId={reg.id}
          field="iracingInvitationSent"
          value={reg.iracingInvitationSent}
        />
      </div>
      <InviteNoticeDetail notice={notice} />
      <div className={row}>
        <span className="text-zinc-400">iRacing accepted</span>
        <RegistrationFlagSelect
          registrationId={reg.id}
          field="iracingInvitationAccepted"
          value={reg.iracingInvitationAccepted}
        />
      </div>
      <div className="flex flex-wrap gap-2 border-t border-zinc-800 pt-3">
        <RegistrationActions reg={reg} capEnabled={capEnabled} editHref={editHref} discord={discord} />
      </div>
    </div>
  );
}

// These are true instants, unlike Round.startsAt, so they need a real zone.
const fmtNoticeTime = (d: Date) =>
  d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Berlin",
  });

/** Under the Invite dropdown in the table: only when a DM did not arrive. */
function InviteNoticeWarning({ notice }: { notice: InviteNoticeState | undefined }) {
  if (!notice) return null;
  const failed = (v: string | null) =>
    v != null && v !== "done" && v !== "off" && v !== ROLE_ALREADY && v !== ROLE_PRIOR;
  const parts = [
    (notice.reminderError ?? notice.noticeError) && "DM",
    failed(notice.role) && "role",
    failed(notice.chat) && "chat",
  ].filter(Boolean);
  if (parts.length === 0) return null;
  const detail = [notice.reminderError ?? notice.noticeError, failed(notice.role) && notice.role, failed(notice.chat) && notice.chat]
    .filter(Boolean)
    .join(" · ");
  return (
    <div className="mt-1 text-[10px] text-red-400" title={detail}>
      ⚠ Discord {parts.join(" + ")} failed
    </div>
  );
}

/**
 * Under the Accepted dropdown: Accepted was set by CLS itself when Invite went
 * to Sent (Andreas, 2026-12-10: the jump was easy to overlook). ROLE_PRIOR =
 * raced an earlier season of the league; ROLE_ALREADY = the old Discord-role
 * test (before v2.79.6), which also hit NEW drivers - check those by hand.
 */
function AutoAcceptedNote({
  notice,
  accepted,
}: {
  notice: InviteNoticeState | undefined;
  accepted: string;
}) {
  if (!notice || accepted !== "YES") return null;
  if (notice.role === ROLE_PRIOR) {
    return (
      <div
        className="mt-1 text-[10px] text-sky-300"
        title="Set automatically when Invite went to Sent: the driver raced an earlier season of this league with an accepted invitation, so he is already in the iRacing league roster. No DM, no reminder."
      >
        ⓘ auto · earlier season
      </div>
    );
  }
  if (notice.role === ROLE_ALREADY) {
    return (
      <div
        className="mt-1 text-[10px] text-amber-300"
        title="NOT a live check. Accepted was set by CLS itself (old rule until 10.12.2026, when Invite went to Sent and the driver had the Discord driver role) - nobody checked iRacing. That rule also hit new drivers: check whether he is really in the iRacing league roster, else set Not accepted. Whether a driver is on the CAS Discord is shown next to his name."
      >
        ⚠ set by CLS (old rule) · check iRacing
      </div>
    );
  }
  return null;
}

function InviteNoticeDetail({ notice }: { notice: InviteNoticeState | undefined }) {
  if (!notice) return null;
  const sentAt = new Date(notice.sentAt);
  if (notice.role === ROLE_PRIOR) {
    return (
      <div className="pb-2.5 text-xs text-zinc-500">
        <p>
          Raced an earlier season of this league with an accepted invitation (
          {fmtNoticeTime(sentAt)}): already in the league roster, so no notice, no chat
          message and no reminder. Accepted was set automatically.
        </p>
      </div>
    );
  }
  if (notice.role === ROLE_ALREADY) {
    return (
      <div className="pb-2.5 text-xs text-zinc-500">
        <p>
          Had the driver role on Discord ({fmtNoticeTime(sentAt)}), so Accepted was set
          automatically and no notice was sent (old rule, before v2.79.6). New drivers can
          hold that role too: check he is really in the iRacing league roster.
        </p>
      </div>
    );
  }
  const line =(key: string, text: string, error: string | null) => (
    <p key={key} className={error ? "text-red-400" : "text-zinc-500"}>
      {text}
      {error ? ` failed: ${error}` : ""}
    </p>
  );
  // null = row from before v2.50.0, "off" = not configured for this league.
  const stepLine = (key: string, label: string, v: string | null) =>
    v == null || v === "off"
      ? null
      : v === "done"
        ? line(key, `${label} done`, null)
        : line(key, label, v);
  return (
    <div className="pb-2.5 text-xs">
      {line(
        "notice",
        `Discord notice ${notice.noticeError ? "" : "sent "}${fmtNoticeTime(sentAt)}`,
        notice.noticeError
      )}
      {stepLine("role", "Driver role", notice.role)}
      {stepLine("chat", "League chat message", notice.chat)}
      {notice.reminderAt
        ? line(
            "reminder",
            `Reminder ${notice.reminderError ? "" : "sent "}${fmtNoticeTime(new Date(notice.reminderAt))}`,
            notice.reminderError
          )
        : line(
            "due",
            `Reminder due ${fmtNoticeTime(new Date(sentAt.getTime() + INVITE_REMINDER_AFTER_MS))} if not accepted`,
            null
          )}
    </div>
  );
}

/**
 * "Download CSV" + "Print / Save as PDF" buttons. CSV is a plain anchor
 * hitting the export GET route (browser triggers a download via the
 * Content-Disposition header). Print opens the printable view in a new
 * tab so the admin can fire Cmd+P → Save as PDF.
 */
function RosterExportButtons({
  slug,
  seasonId,
}: {
  slug: string;
  seasonId: string;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <a
        href={`/admin/leagues/${slug}/seasons/${seasonId}/roster/export`}
        className="rounded border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-sm text-zinc-200 hover:bg-zinc-700"
        title="Comma-separated values. Opens in Google Sheets, Excel, Numbers."
      >
        Download CSV
      </a>
      <a
        href={`/admin/leagues/${slug}/seasons/${seasonId}/roster/export?format=xlsx`}
        className="rounded border border-emerald-700/60 bg-emerald-900/40 px-3 py-1.5 text-sm text-emerald-100 hover:bg-emerald-800/50"
        title="Excel file (.xlsx) — opens directly in Excel, Numbers or Google Sheets."
      >
        Download Excel
      </a>
      <a
        href={`/admin/leagues/${slug}/seasons/${seasonId}/roster/print`}
        target="_blank"
        rel="noopener noreferrer"
        className="rounded border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-sm text-zinc-200 hover:bg-zinc-700"
        title="Opens a print-friendly view in a new tab. Use the browser's print dialog → 'Save as PDF'."
      >
        Print / Save as PDF
      </a>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    PENDING: "bg-amber-900 text-amber-200",
    APPROVED: "bg-emerald-900 text-emerald-200",
    REJECTED: "bg-red-900 text-red-200",
    WITHDRAWN: "bg-zinc-800 text-zinc-400",
  };
  return (
    <span
      className={`inline-block rounded px-2 py-0.5 text-xs ${styles[status] ?? ""}`}
    >
      {status}
    </span>
  );
}
