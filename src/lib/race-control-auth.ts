/** Who may write race control data: the logger token of a CLS ADMIN or STEWARD (iCASControl). */
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { tokenFromRequest, userByRaceLoggerToken } from "@/lib/race-logger";

export async function stewardFromRequest(req: NextRequest) {
  const fail = (error: string, status: number) => ({ error: NextResponse.json({ ok: false, error }, { status }) });
  const user = await userByRaceLoggerToken(tokenFromRequest(req));
  if (!user) return fail("Invalid or unknown token", 401);
  const row = await prisma.user.findUnique({ where: { id: user.id }, select: { role: true } });
  if (!row || (row.role !== "ADMIN" && row.role !== "STEWARD")) {
    return fail("Only stewards and admins may send race control data", 403);
  }
  return { user };
}
