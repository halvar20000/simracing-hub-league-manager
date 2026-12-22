"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-helpers";
import { generateRaceLoggerToken } from "@/lib/race-logger";
import { approvePairing, denyPairing, findByUserCode, normUserCode } from "@/lib/simhub-pair";
import { touchSimhubUser } from "@/lib/simhub-records";

function back(code: string, result: string): never {
  redirect(`/simhub/pair?code=${encodeURIComponent(code)}&result=${result}`);
}

/** The signed-in driver confirms the code shown in SimHub. */
export async function confirmSimhubPairing(formData: FormData): Promise<void> {
  const me = await requireAuth();
  const code = normUserCode(formData.get("code")) ?? "";
  const p = code ? findByUserCode(code) : null;
  if (!p || p.status !== "pending") back(code, "expired");

  const user = await prisma.user.findUnique({
    where: { id: me.id },
    select: {
      isActive: true, name: true, firstName: true, lastName: true,
      iracingMemberId: true, raceLoggerToken: true,
    },
  });
  if (!user || !user.isActive) back(code, "error");
  if (!user.iracingMemberId) back(code, "noiracing");

  // reuse the existing token: replacing it would cut off his Race Logger
  let token = user.raceLoggerToken;
  if (!token) {
    token = generateRaceLoggerToken();
    await prisma.user.update({
      where: { id: me.id },
      data: { raceLoggerToken: token, raceLoggerTokenCreatedAt: new Date() },
    });
  }
  const name = [user.firstName, user.lastName].filter(Boolean).join(" ").trim() || user.name || "Driver";
  if (!approvePairing(code, { token, iracingId: user.iracingMemberId, name })) back(code, "expired");
  await touchSimhubUser(me.id, { paired: true });
  back(code, "ok");
}

export async function denySimhubPairing(formData: FormData): Promise<void> {
  await requireAuth();
  const code = normUserCode(formData.get("code")) ?? "";
  if (code) denyPairing(code);
  back(code, "denied");
}
