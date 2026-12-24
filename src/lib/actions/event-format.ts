"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-helpers";
import { eventFormatFromForm } from "@/lib/event-format";

function jsonOrNull(fd: FormData) {
  if (fd.get("ef_clear") === "on") return Prisma.DbNull;
  const f = eventFormatFromForm(fd);
  return f ? (f as unknown as Prisma.InputJsonValue) : Prisma.DbNull;
}

/** Season-wide event format ("Fahrplan"), applies to every round. */
export async function saveSeasonEventFormat(leagueSlug: string, seasonId: string, fd: FormData) {
  await requireAdmin();
  const season = await prisma.season.findFirst({
    where: { id: seasonId, league: { slug: leagueSlug } },
    select: { id: true },
  });
  if (!season) throw new Error("Season not found");
  await prisma.season.update({ where: { id: seasonId }, data: { eventFormat: jsonOrNull(fd) } });
  revalidatePath(`/admin/leagues/${leagueSlug}/seasons/${seasonId}/edit`);
  redirect(`/admin/leagues/${leagueSlug}/seasons/${seasonId}/edit?format=saved#event-format`);
}

/** Per-round override; empty / "clear" = the season's format applies again. */
export async function saveRoundEventFormat(
  leagueSlug: string,
  seasonId: string,
  roundId: string,
  fd: FormData
) {
  await requireAdmin();
  const round = await prisma.round.findFirst({
    where: { id: roundId, seasonId, season: { league: { slug: leagueSlug } } },
    select: { id: true },
  });
  if (!round) throw new Error("Round not found");
  await prisma.round.update({ where: { id: roundId }, data: { eventFormat: jsonOrNull(fd) } });
  const base = `/admin/leagues/${leagueSlug}/seasons/${seasonId}/rounds/${roundId}`;
  revalidatePath(base);
  redirect(`${base}?format=saved#event-format`);
}
