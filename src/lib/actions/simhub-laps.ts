"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/auth-helpers";
import { deleteLap, mateOf, parseSlot, setShared, setTemplate } from "@/lib/simhub-laps";

const slotOf = (f: FormData) => parseSlot(f.get("track"), f.get("car"), f.get("wet"));

export async function deleteMyLap(f: FormData): Promise<void> {
  const me = await requireAuth();
  const slot = slotOf(f);
  if (slot) await deleteLap(me.id!, slot);
  revalidatePath("/simhub/laps");
  revalidatePath("/simhub/team");
  redirect("/simhub/laps");
}

export async function shareMyLaps(f: FormData): Promise<void> {
  const me = await requireAuth();
  await setShared(me.id!, f.get("shared") === "1");
  revalidatePath("/simhub/laps");
  revalidatePath("/simhub/team");
}

/** owner "" = back to my own lap. */
export async function chooseTemplate(f: FormData): Promise<void> {
  const me = await requireAuth();
  const slot = slotOf(f);
  const owner = String(f.get("owner") ?? "");
  if (!slot) return;
  if (!owner) await setTemplate(me.id!, slot, null);
  else if (owner !== me.id && (await mateOf(me.id!, owner))) await setTemplate(me.id!, slot, owner);
  revalidatePath("/simhub/laps");
  revalidatePath("/simhub/team");
}
