import { mergeExtraMembers } from "@/lib/team-members";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import TableFilter from "@/components/TableFilter";
import { SortableTableEnhancer } from "@/components/SortableTableEnhancer";
import { SortableGroupedTableEnhancer } from "@/components/SortableGroupedTableEnhancer";
import { FilteredRosterButtons } from "@/components/FilteredRosterButtons";
import { DoubleScrollWrapper } from "@/components/DoubleScrollWrapper";
import TeamManageModal from "@/components/TeamManageModal";

import type { Metadata } from "next";
import { pageMetadata } from "@/lib/og";
import { compareStartNumber } from "@/lib/start-number";
import { getSeasonCapInfo, getWaitlist } from "@/lib/waitlist";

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
  if (!season || season.league.slug !== slug)
    return pageMetadata({
      title: "Roster not found",
      description: "This roster does not exist or is no longer available.",
    });
  const title = `Roster — ${season.league.name} ${season.name} ${season.year}`;
  return pageMetadata({
    title,
    description: `Driver list for ${season.league.name} ${season.name} ${season.year}.`,
    url: `/leagues/${slug}/seasons/${seasonId}/roster`,
  });
}


export default async function PublicSeasonRoster({
  params,
}: {
  params: Promise<{ slug: string; seasonId: string }>;
}) {
  const { slug, seasonId } = await params;
  const season = await prisma.season.findUnique({
    where: { id: seasonId },
    include: { league: true },
  });
  if (!season || season.league.slug !== slug) notFound();

  if (season.teamRegistration) {
    // Signed-in chefs/managers get a "Manage team" link on their own team;
    // admins see it on every team.
    const session = await auth();
    const viewerId = session?.user?.id ?? null;
    const viewerIsAdmin = viewerId
      ? (
          await prisma.user.findUnique({
            where: { id: viewerId },
            select: { role: true },
          })
        )?.role === "ADMIN"
      : false;
    const rawTeams = await prisma.team.findMany({
      where: { seasonId },
      orderBy: { createdAt: "asc" },
      include: {
        registrations: {
          where: {
            status: { in: ["APPROVED", "PENDING"] },
            isTeamManager: false,
          },
          include: { user: true, carClass: true, car: true },
          orderBy: { createdAt: "asc" },
        },
        extraMembers: {
          where: { registration: { status: { in: ["APPROVED", "PENDING"] }, isTeamManager: false } },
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
    // Non-driving team managers — listed separately, never in the driver
    // table. Source of truth is Team.managerUserId (one manager may run
    // several teams), so build one row per managed team.
    const managedTeams = teamsWithRegs.filter((t) => t.managerUserId);
    const managerUsers = await prisma.user.findMany({
      where: { id: { in: managedTeams.map((t) => t.managerUserId!) } },
      select: { id: true, firstName: true, lastName: true },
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
    const fmtDate = (d: Date) =>
      d.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });

    return (
      <div className="space-y-6">
        <div>
          <Link
            href={`/leagues/${slug}/seasons/${seasonId}`}
            className="text-sm text-zinc-400 hover:text-zinc-200"
          >
            ← {season.league.name} {season.name} {season.year}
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
                  <span className="ml-1 text-zinc-500">
                    ({pendingTotal} pending)
                  </span>
                )}
              </p>
            </div>
            {/* Team-mode keeps the server-side export route because
                the team table doesn't have the SortableTableEnhancer
                (sort would break team grouping). The client-side
                FilteredRosterButtons requires data-r-<col> rows. */}
            <PublicRosterExportButtons slug={slug} seasonId={seasonId} />
          </div>
        </div>

        {teamsWithRegs.length === 0 ? (
          <p className="rounded border border-zinc-800 bg-zinc-900 p-4 text-sm text-zinc-400">
            No teams registered yet.
          </p>
        ) : (
          <div className="rounded border border-zinc-800">
            <SortableGroupedTableEnhancer tableId="publicTeamRosterTable" />
            <DoubleScrollWrapper>
            <table id="publicTeamRosterTable" className="w-max min-w-full text-sm freeze-driver-col">
              <thead className="bg-zinc-900 text-left align-bottom text-zinc-400">
                <tr>
                  <th data-col="registered" className="px-4 py-3">Registered</th>
                  <th data-col="team" className="px-4 py-3">Team</th>
                  <th data-col="name" className="px-4 py-3 driver-col">Driver</th>
                  <th data-col="class" className="px-4 py-3">Class</th>
                  <th data-col="car" className="px-4 py-3">Car</th>
                  <th data-col="irid" className="px-4 py-3">iRacing ID</th>
                  <th data-col="irating" className="px-4 py-3">iRating</th>
                  <th data-col="invsent" className="px-4 py-3">
                    <div className="text-[10px] uppercase tracking-wide text-zinc-500">
                      iRacing
                    </div>
                    Invite
                  </th>
                  <th data-col="invaccepted" className="px-4 py-3">
                    <div className="text-[10px] uppercase tracking-wide text-zinc-500">
                      iRacing
                    </div>
                    Accepted
                  </th>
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
                      className={`hover:bg-zinc-900 ${ri === 0 ? "cw-group-start" : "cw-group-cont"}`}
                    >
                      <td className="px-4 py-3 align-top text-zinc-400">
                        <div className="cw-group-cell">{fmtDate(team.createdAt)}</div>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="cw-group-cell">
                          <div className="font-semibold text-zinc-100">
                            {team.name}
                          </div>
                          {viewerId &&
                            (viewerIsAdmin ||
                              team.leaderUserId === viewerId ||
                              team.managerUserId === viewerId) && (
                              <TeamManageModal
                                teamId={team.id}
                                className="mt-1 inline-block rounded border border-orange-700 bg-orange-950/30 px-2 py-0.5 text-[11px] font-medium text-orange-300 hover:bg-orange-900/40"
                              />
                            )}
                        </div>
                      </td>
                      <td className="px-4 py-3 driver-col">
                        <div className={`font-medium ${reg.retiredAt ? "text-zinc-500 line-through decoration-red-500/60" : ""}`}>
                          {reg.user.iracingMemberId ? (
                            <Link
                              href={`/drivers/${reg.user.iracingMemberId}`}
                              className="hover:text-orange-400"
                            >
                              {reg.user.firstName} {reg.user.lastName}
                            </Link>
                          ) : (
                            <>
                              {reg.user.firstName} {reg.user.lastName}
                            </>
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
                          {reg.retiredAt && (
                            <span className="ml-2 rounded bg-amber-950 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-amber-300 no-underline">
                              Retired
                            </span>
                          )}
                        </div>
                        {reg.status === "PENDING" && (
                          <div className="mt-0.5 inline-block rounded bg-amber-900/40 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-200">
                            Pending
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-zinc-400">
                        {reg.carClass?.name ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-zinc-400">
                        {reg.car?.name ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-zinc-400">
                        {reg.user.iracingMemberId ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-zinc-400">{reg.iRating ?? "—"}</td>
                      <td className="px-4 py-3">
                        <FlagBadge
                          value={reg.iracingInvitationSent}
                          labels={{ YES: "Sent", NO: "Not sent" }}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <FlagBadge
                          value={reg.iracingInvitationAccepted}
                          labels={{ YES: "Accepted", NO: "Not accepted" }}
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            </DoubleScrollWrapper>
          </div>
        )}

        {managerRows.length > 0 && (
          <div className="space-y-2">
            <h2 className="font-display text-sm font-semibold uppercase tracking-widest text-zinc-500">
              Team managers
            </h2>
            <div className="overflow-x-auto rounded border border-zinc-800">
              <table className="w-full text-sm">
                <thead className="bg-zinc-900 text-left text-zinc-400">
                  <tr>
                    <th className="px-4 py-2">Manager</th>
                    <th className="px-4 py-2">Team</th>
                  </tr>
                </thead>
                <tbody>
                  {managerRows.map((row) => (
                    <tr
                      key={row.teamId}
                      className="border-t border-zinc-800 hover:bg-zinc-900"
                    >
                      <td className="px-4 py-2 font-medium">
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
                      <td className="px-4 py-2 text-zinc-400">{row.teamName}</td>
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
    where: { seasonId, status: { in: ["APPROVED", "PENDING"] } },
    include: {
      user: true,
      team: true,
      carClass: true,
      car: true,
    },
    orderBy: [
      { carClass: { displayOrder: "asc" } },
      { user: { lastName: "asc" } },
    ],
  });
  // Numeric-aware ordering by start number (text field, leading zeros allowed),
  // keeping car-class order primary and last name as final tiebreak.
  registrations.sort((a, b) => {
    const ao = a.carClass?.displayOrder ?? 9999;
    const bo = b.carClass?.displayOrder ?? 9999;
    if (ao !== bo) return ao - bo;
    const sn = compareStartNumber(a.startNumber, b.startNumber);
    if (sn !== 0) return sn;
    return (a.user.lastName ?? "").localeCompare(b.user.lastName ?? "");
  });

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
  // Driver Class (Pro/Am) column for Pro/Am seasons; the car-class "Class"
  // column only for genuine multi-car-class seasons (e.g. IEC).
  const showProAm = season.proAmEnabled || proAmIsClass;
  const showClass = season.isMulticlass && !proAmIsClass;
  const pendingCount = registrations.filter((r) => r.status === "PENDING").length;
  const showFee =
    !!season.league.registrationFee && season.league.registrationFee > 0;

  // Waiting list (active only when the season has a maxDrivers cap). Waitlisted
  // drivers are APPROVED-but-over-cap; show them in a separate panel, not the
  // confirmed grid table.
  const capInfo = await getSeasonCapInfo(seasonId);
  const waitlist = capInfo.enabled ? await getWaitlist(seasonId) : [];
  const gridRegistrations = registrations.filter((r) => r.waitlistedAt == null);
  // Retired drivers stay in the table but no longer hold a seat: count them
  // separately (Andreas, 2026-12-29: "61 drivers" on a full 60-seat grid).
  const retiredCount = gridRegistrations.filter((r) => r.retiredAt != null).length;
  const driverCount = gridRegistrations.length - retiredCount;
  // GT3 WCT: only drivers who took part in a classification event may start
  // Round 1 (admin flag eligibleRound1, roster column "Eligible R1"). Shown
  // publicly until R1 is completed — and only once the admins have started
  // ticking the flag this season (default is false for everyone, so before
  // that the whole grid would read "not eligible").
  const round1 =
    season.league.slug === "cas-gt3-wct"
      ? await prisma.round.findFirst({
          where: { seasonId, roundNumber: 1 },
          select: { id: true, status: true },
        })
      : null;
  const showR1Gate =
    !!round1 &&
    round1.status !== "COMPLETED" &&
    registrations.some((r) => r.status === "APPROVED" && r.eligibleRound1);
  const notEligibleR1 = showR1Gate
    ? gridRegistrations.filter((r) => r.status === "APPROVED" && !r.eligibleRound1 && !r.retiredAt)
    : [];
  const eligibleById = new Map(registrations.map((r) => [r.id, r.eligibleRound1]));
  const r1FillIns =
    showR1Gate && round1
      ? new Map(
          (
            await prisma.roundFillIn.findMany({
              where: { roundId: round1.id },
              select: { registrationId: true, acceptedAt: true },
            })
          ).map((f) => [f.registrationId, f.acceptedAt != null])
        )
      : new Map<string, boolean>();
  const fmtWaitDate = (d: Date) =>
    d.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/leagues/${slug}/seasons/${seasonId}`}
          className="text-sm text-zinc-400 hover:text-zinc-200"
        >
          ← {season.league.name} {season.name} {season.year}
        </Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Roster</h1>
            <p className="mt-1 text-sm text-zinc-400">
              {driverCount} {driverCount === 1 ? "driver" : "drivers"}
              {retiredCount > 0 && (
                <span
                  className="ml-1 text-zinc-500"
                  title="Left the season: results and points stay, the grid seat is free again"
                >
                  · {retiredCount} retired
                </span>
              )}
              {pendingCount > 0 && (
                <span className="ml-1 text-zinc-500">
                  ({pendingCount} pending)
                </span>
              )}
              {capInfo.enabled && capInfo.waitlistCount > 0 && (
                <span className="ml-2 rounded bg-cyan-900/40 px-2 py-0.5 text-xs text-cyan-200">
                  {capInfo.waitlistCount} on waiting list
                </span>
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-start gap-2">
            <FilteredRosterButtons
              tableId="publicRosterTable"
              filenameBase={`roster-${slug}-${season.name.replace(/\s+/g, "-")}-${season.year}`}
            />
            <a
              href={`/leagues/${slug}/seasons/${seasonId}/roster/export-json`}
              download
              className="rounded border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-sm text-zinc-200 hover:bg-zinc-700 no-print"
              title="Full roster as a JSON file, including Pro/Am and GDC allocations. Not affected by on-page filters."
            >
              Download JSON
            </a>
          </div>
        </div>
      </div>

      {notEligibleR1.length > 0 && (
        <div className="rounded border border-red-900/60 bg-red-950/30 p-3 text-sm text-red-200">
          <b>Round 1:</b> {notEligibleR1.length}{" "}
          {notEligibleR1.length === 1 ? "driver is" : "drivers are"} not eligible to start Round 1 — they did not
          take part in one of the classification events. They may race from Round 2 on. Their Round 1 places go to the
          waiting list in registration order.
          <div className="mt-1 text-xs text-red-300/80">
            {notEligibleR1.map((r) => `${r.user.firstName ?? ""} ${r.user.lastName ?? ""}`.trim()).join(" · ")}
          </div>
        </div>
      )}

      {gridRegistrations.length === 0 ? (
        <p className="rounded border border-zinc-800 bg-zinc-900 p-4 text-sm text-zinc-400">
          No drivers registered yet.
        </p>
      ) : (
        <>
          <TableFilter
            tableId="publicRosterTable"
            placeholder="Filter drivers by name, iRacing ID, team, car…"
          />
          <SortableTableEnhancer tableId="publicRosterTable" />
          {/* Freeze the first (Driver) column when scrolling
              horizontally. position: sticky needs an opaque background
              per cell, so we set explicit bgs here (zinc-900 for header,
              zinc-950 for body, zinc-900 on row hover). The filter row
              injected by SortableTableEnhancer lives in <thead> too, so
              its first <th> picks up the same rule automatically. */}
          <style>{`
            #publicRosterTable thead th:first-child,
            #publicRosterTable tbody td:first-child {
              position: sticky;
              left: 0;
            }
            #publicRosterTable thead th:first-child {
              background-color: rgb(24 24 27);
              z-index: 2;
            }
            #publicRosterTable tbody td:first-child {
              background-color: rgb(9 9 11);
              z-index: 1;
            }
            #publicRosterTable tbody tr:hover td:first-child {
              background-color: rgb(24 24 27);
            }
            /* Print / Save-as-PDF mode: hide UI chrome, switch the
               table to a light theme. Filtered rows already have
               display:none, so the PDF only includes visible ones. */
            @media print {
              @page { size: A4 landscape; margin: 10mm; }
              html, body { background: white !important; color: #111 !important; }
              .no-print, nav, header { display: none !important; }
              #publicRosterTable tr.cw-filter-row { display: none !important; }
              #publicRosterTable .cw-sort-ind { display: none !important; }
              #publicRosterTable, #publicRosterTable thead, #publicRosterTable tbody,
              #publicRosterTable tr, #publicRosterTable th, #publicRosterTable td {
                background: white !important;
                color: #111 !important;
                border-color: #ddd !important;
              }
              #publicRosterTable thead th:first-child,
              #publicRosterTable tbody td:first-child,
              #publicRosterTable tbody tr:hover td:first-child {
                background: white !important;
                position: static !important;
              }
            }
          `}</style>
          <div className="overflow-x-auto rounded border border-zinc-800">
            <table id="publicRosterTable" className="w-full text-sm">
              <thead className="bg-zinc-900 text-left align-bottom text-zinc-400">
                <tr>
                  {/* Driver first so the sticky-first-column freeze
                      pins the driver name as you scroll right. */}
                  <th data-col="name" className="px-4 py-3 driver-col">Driver</th>
                  <th data-col="num" className="px-4 py-3">#</th>
                  <th data-col="irid" className="px-4 py-3">iRacing ID</th>
                  <th data-col="team" className="px-4 py-3">Team</th>
                  {showClass && <th data-col="class" className="px-4 py-3">Class</th>}
                  {showProAm && <th data-col="proam" className="px-4 py-3">Pro/Am</th>}
                  <th data-col="car" className="px-4 py-3">Car</th>
                  {showFee && (
                    <th data-col="fee" className="px-4 py-3">Fee</th>
                  )}
                  <th data-col="invsent" className="px-4 py-3">
                    <div className="text-[10px] uppercase tracking-wide text-zinc-500">
                      iRacing
                    </div>
                    Invite
                  </th>
                  <th data-col="invaccepted" className="px-4 py-3">
                    <div className="text-[10px] uppercase tracking-wide text-zinc-500">
                      iRacing
                    </div>
                    Accepted
                  </th>
                </tr>
              </thead>
              <tbody>
                {gridRegistrations.map((r) => (
                  <tr
                    key={r.id}
                    data-filter={[
                      r.user.firstName,
                      r.user.lastName,
                      r.user.name,
                      r.user.iracingMemberId,
                      r.startNumber,
                      r.team?.name,
                      r.carClass?.name,
                      r.proAmClass,
                      r.car?.name,
                    ]
                      .filter((x) => x != null && x !== "")
                      .join(" ")
                      .toLowerCase()}
                    // Display-form values for the SortableTableEnhancer
                    // (it lowercases at compare time) + the client-side
                    // FilteredRosterButtons CSV exporter.
                    data-r-name={`${r.user.firstName ?? ""} ${r.user.lastName ?? ""}`.trim()}
                    data-r-num={r.startNumber ?? ""}
                    data-r-irid={r.user.iracingMemberId ?? ""}
                    data-r-team={r.team?.name ?? "Independent"}
                    data-r-class={r.carClass?.name ?? ""}
                    data-r-proam={r.proAmClass ?? ""}
                    data-r-car={r.car?.name ?? ""}
                    data-r-fee={r.startingFeePaid === "YES" ? "Paid" : r.startingFeePaid === "FREE" ? "Free" : r.startingFeePaid === "NO" ? "Not paid" : "Pending"}
                    data-r-invsent={r.iracingInvitationSent === "YES" ? "Sent" : r.iracingInvitationSent === "NO" ? "Not sent" : "Pending"}
                    data-r-invaccepted={r.iracingInvitationAccepted === "YES" ? "Accepted" : r.iracingInvitationAccepted === "NO" ? "Not accepted" : "Pending"}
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
                          <>
                            {r.user.firstName} {r.user.lastName}
                          </>
                        )}
                        {r.retiredAt && (
                          <span className="ml-2 rounded bg-amber-950 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-amber-300 no-underline">
                            Retired
                          </span>
                        )}
                      </div>
                      {showR1Gate && r.status === "APPROVED" && !r.eligibleRound1 && !r.retiredAt && (
                        <div
                          className="mt-0.5 inline-block rounded bg-red-950 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-red-300"
                          title="No classification event driven — may not start Round 1, eligible from Round 2"
                        >
                          Not eligible for R1
                        </div>
                      )}
                      {r.status === "PENDING" && (
                        <div className="mt-0.5 inline-block rounded bg-amber-900/40 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-200">
                          Pending
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-zinc-400">
                      {r.startNumber ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-zinc-400">
                      {r.user.iracingMemberId ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-zinc-400">
                      {r.team?.name ?? "Independent"}
                    </td>
                    {showClass && (
                      <td className="px-4 py-3 text-zinc-400">
                        {r.carClass?.name ?? "—"}
                      </td>
                    )}
                    {showProAm && (
                      <td className="px-4 py-3 text-zinc-400">
                        {r.proAmClass ?? "—"}
                      </td>
                    )}
                    <td className="px-4 py-3 text-zinc-400">
                      {r.car?.name ?? "—"}
                    </td>
                    {showFee && (
                      <td className="px-4 py-3">
                        <FlagBadge
                          value={r.startingFeePaid}
                          labels={{ YES: "Paid", NO: "Not paid" }}
                        />
                      </td>
                    )}
                    <td className="px-4 py-3">
                      <FlagBadge
                        value={r.iracingInvitationSent}
                        labels={{ YES: "Sent", NO: "Not sent" }}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <FlagBadge
                        value={r.iracingInvitationAccepted}
                        labels={{ YES: "Accepted", NO: "Not accepted" }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {capInfo.enabled && waitlist.length > 0 && (
        <div className="space-y-2">
          <h2 className="font-display text-sm font-semibold uppercase tracking-widest text-zinc-500">
            Waiting list
          </h2>
          <p className="text-xs text-zinc-500">
            The grid is full ({capInfo.cap} drivers). These drivers are on the
            waiting list in registration order — if a confirmed driver drops out
            of a race, the next in line is offered the spot.
          </p>
          <div className="overflow-x-auto rounded border border-zinc-800">
            <table className="w-full text-sm">
              <thead className="bg-zinc-900 text-left text-zinc-400">
                <tr>
                  <th className="px-4 py-2 w-12">#</th>
                  <th className="px-4 py-2">Driver</th>
                  <th className="px-4 py-2">Start #</th>
                  <th className="px-4 py-2">iRacing ID</th>
                  <th className="px-4 py-2">Team</th>
                  {showClass && <th className="px-4 py-2">Class</th>}
                  {showProAm && <th className="px-4 py-2">Pro/Am</th>}
                  <th className="px-4 py-2">Car</th>
                  <th className="px-4 py-2">Registered</th>
                </tr>
              </thead>
              <tbody>
                {waitlist.map((w) => {
                  // the waitlisted registrations are in `registrations` too
                  // (APPROVED, waitlistedAt set) - same columns as the grid
                  const wr = registrations.find((r) => r.id === w.registrationId);
                  return (
                  <tr
                    key={w.registrationId}
                    className="border-t border-zinc-800 hover:bg-zinc-900"
                  >
                    <td className="px-4 py-2 tabular-nums text-cyan-300">
                      {w.position}
                    </td>
                    <td className="px-4 py-2 font-medium text-zinc-100">
                      {w.name ?? "—"}
                      {showR1Gate && r1FillIns.has(w.registrationId) && (
                        <span className="ml-2 rounded bg-emerald-950 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-300">
                          {r1FillIns.get(w.registrationId) ? "Starts R1" : "R1 place offered"}
                        </span>
                      )}
                      {showR1Gate && !r1FillIns.has(w.registrationId) && eligibleById.get(w.registrationId) === false && (
                        <span className="ml-2 rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-zinc-400">
                          Not eligible for R1
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2 text-zinc-400">{wr?.startNumber ?? w.startNumber ?? "—"}</td>
                    <td className="px-4 py-2 text-zinc-400">{wr?.user.iracingMemberId ?? "—"}</td>
                    <td className="px-4 py-2 text-zinc-400">{wr?.team?.name ?? "Independent"}</td>
                    {showClass && <td className="px-4 py-2 text-zinc-400">{wr?.carClass?.name ?? "—"}</td>}
                    {showProAm && <td className="px-4 py-2 text-zinc-400">{wr?.proAmClass ?? "—"}</td>}
                    <td className="px-4 py-2 text-zinc-400">{wr?.car?.name ?? "—"}</td>
                    <td className="px-4 py-2 text-zinc-400 tabular-nums">
                      {fmtWaitDate(w.registeredAt)}
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Public-side roster export buttons. CSV is a plain anchor that hits
 * the public GET export route (no auth gate). Print opens the public
 * printable view in a new tab.
 */
function PublicRosterExportButtons({
  slug,
  seasonId,
}: {
  slug: string;
  seasonId: string;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <a
        href={`/leagues/${slug}/seasons/${seasonId}/roster/export`}
        className="rounded border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-sm text-zinc-200 hover:bg-zinc-700"
        title="Comma-separated values. Opens in Google Sheets, Excel, Numbers."
      >
        Download CSV
      </a>
      <a
        href={`/leagues/${slug}/seasons/${seasonId}/roster/export-json`}
        download
        className="rounded border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-sm text-zinc-200 hover:bg-zinc-700"
        title="Full roster as a JSON file, including team, car class and driver allocations."
      >
        Download JSON
      </a>
      <a
        href={`/leagues/${slug}/seasons/${seasonId}/roster/print`}
        target="_blank"
        rel="noopener noreferrer"
        className="rounded border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-sm text-zinc-200 hover:bg-zinc-700"
        title="Print-friendly view in a new tab. Use the browser's print dialog → 'Save as PDF'."
      >
        Print / Save as PDF
      </a>
    </div>
  );
}

function FlagBadge({
  value,
  labels,
}: {
  value: "PENDING" | "YES" | "NO" | "FREE";
  labels: { YES: string; NO: string };
}) {
  const safe = value === "PENDING" ? "NO" : value;
  const cls =
    safe === "YES"
      ? "border-emerald-700/50 bg-emerald-950/40 text-emerald-200"
      : safe === "FREE"
      ? "border-sky-700/50 bg-sky-950/40 text-sky-200"
      : "border-red-800/50 bg-red-950/40 text-red-200";
  const text = safe === "YES" ? labels.YES : safe === "FREE" ? "Free" : labels.NO;
  return (
    <span
      className={`inline-block rounded border px-2 py-0.5 text-xs ${cls}`}
    >
      {text}
    </span>
  );
}
