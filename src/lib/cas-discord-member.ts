/**
 * Is a CLS driver on the CAS Discord server? (Thomas, 2026-12-10: being on
 * the CAS Discord is a MUST. Nico Baumann was registered for GT3 WCT without
 * ever joining it.)
 *
 * Asked live through the bot (GET /guilds/{id}/members/{user}), so it is right
 * the moment someone joins or leaves. Results are cached in this process for a
 * few minutes so a roster page with 100 drivers does not hit Discord on every
 * load. A driver without a linked Discord account (teammates the team leader
 * entered by hand) can only be recognised once he logs in to CLS with Discord.
 *
 * "unknown" = Discord could not tell (no bot token, guild not configured,
 * Discord down). Callers never block on "unknown".
 */
import { prisma } from "@/lib/prisma";
import { getGuildMember } from "@/lib/discord-bot";
import { discordIdForUser } from "@/lib/waitlist";

export type CasDiscordState = "member" | "not-member" | "no-discord" | "unknown";

/** Public invite to the CAS Discord (also shown on the team registration form). */
export const CAS_DISCORD_INVITE = "https://discord.gg/DFzazSxj";

const MEMBER_TTL_MS = 10 * 60_000;
const NOT_MEMBER_TTL_MS = 60_000;
const cache = new Map<string, { state: CasDiscordState; until: number }>();

export function casGuildId(leagueGuildId?: string | null): string | null {
  return process.env.CAS_DISCORD_GUILD_ID || leagueGuildId || null;
}

async function checkDiscordId(guildId: string, discordId: string): Promise<CasDiscordState> {
  const key = `${guildId}:${discordId}`;
  const hit = cache.get(key);
  if (hit && hit.until > Date.now()) return hit.state;
  const res = await getGuildMember(guildId, discordId);
  let state: CasDiscordState;
  if (res.ok) state = "member";
  else if (res.status === 404) state = "not-member"; // Unknown Member
  else state = "unknown";
  if (state !== "unknown") {
    cache.set(key, {
      state,
      until: Date.now() + (state === "member" ? MEMBER_TTL_MS : NOT_MEMBER_TTL_MS),
    });
  }
  return state;
}

/** One driver. `fresh` skips the cache (registration / approval). */
export async function casDiscordState(
  userId: string,
  leagueGuildId?: string | null,
  fresh = false
): Promise<CasDiscordState> {
  const guildId = casGuildId(leagueGuildId);
  if (!guildId) return "unknown";
  const discordId = await discordIdForUser(userId);
  if (!discordId) return "no-discord";
  if (fresh) cache.delete(`${guildId}:${discordId}`);
  const state = await checkDiscordId(guildId, discordId);
  if (state === "member" || state === "not-member") {
    await prisma.user
      .update({ where: { id: userId }, data: { casDiscordGuildMember: state === "member" } })
      .catch(() => {});
  }
  return state;
}

const LIST_TTL_MS = 2 * 60_000;
let listCache: { guildId: string; ids: Set<string>; until: number } | null = null;

/** Every member id of the guild (bot needs the Server Members intent, which
 *  the welcome job already uses). null = could not read the list. */
async function guildMemberIds(guildId: string): Promise<Set<string> | null> {
  if (listCache && listCache.guildId === guildId && listCache.until > Date.now()) {
    return listCache.ids;
  }
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token) return null;
  const ids = new Set<string>();
  let after = "0";
  try {
    for (;;) {
      const res = await fetch(
        `https://discord.com/api/v10/guilds/${guildId}/members?limit=1000&after=${after}`,
        { headers: { Authorization: `Bot ${token}` }, cache: "no-store" }
      );
      if (!res.ok) return null;
      const batch = (await res.json()) as Array<{ user?: { id: string } }>;
      for (const m of batch) if (m.user?.id) ids.add(m.user.id);
      if (batch.length < 1000) break;
      const last = batch[batch.length - 1]?.user?.id;
      if (!last) break;
      after = last;
    }
  } catch {
    return null;
  }
  listCache = { guildId, ids, until: Date.now() + LIST_TTL_MS };
  return ids;
}

/** Many drivers (roster page): one member-list read, else a few single
 *  requests at a time; cached. */
export async function casDiscordStates(
  userIds: string[],
  leagueGuildId?: string | null
): Promise<Map<string, CasDiscordState>> {
  const out = new Map<string, CasDiscordState>();
  const ids = [...new Set(userIds)];
  const guildId = casGuildId(leagueGuildId);
  if (!guildId) {
    for (const id of ids) out.set(id, "unknown");
    return out;
  }
  const [accounts, users] = await Promise.all([
    prisma.account.findMany({
      where: { userId: { in: ids }, provider: "discord" },
      select: { userId: true, providerAccountId: true },
    }),
    prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, discordId: true } }),
  ]);
  const discordOf = new Map<string, string>();
  for (const u of users) if (u.discordId) discordOf.set(u.id, u.discordId);
  for (const a of accounts) discordOf.set(a.userId, a.providerAccountId);

  const members = await guildMemberIds(guildId);
  if (members) {
    for (const id of ids) {
      const d = discordOf.get(id);
      out.set(id, !d ? "no-discord" : members.has(d) ? "member" : "not-member");
    }
    return out;
  }

  const queue = ids.slice();
  const worker = async () => {
    for (let id = queue.shift(); id; id = queue.shift()) {
      const d = discordOf.get(id);
      out.set(id, d ? await checkDiscordId(guildId, d) : "no-discord");
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  return out;
}

/** Short English reason for an admin, null when the driver may be approved. */
export function approvalBlock(state: CasDiscordState): string | null {
  if (state === "not-member") return "is not on the CAS Discord";
  if (state === "no-discord")
    return "has no Discord account linked in CLS (he must log in to CLS with Discord once)";
  return null;
}
