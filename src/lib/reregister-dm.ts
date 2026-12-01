/**
 * "Come back" Discord DMs (v2.78.0, agreed with Andreas 2026-12-01).
 *
 * When a solo season is OPEN_REGISTRATION, drivers of the league's previous
 * two seasons (the running one + the one before) who have not registered for
 * it yet get ONE personal DM with the registration link, `delayDays` after
 * registration opened (= the season's first registration). Optionally ONE
 * reminder `reminderDaysBefore` days before the first round, only to drivers
 * who got the first DM and are still not registered.
 *
 * Per league, off by default: AppSetting `rereg-dm:<leagueId>` (config).
 * Sends: one AppSetting row per (season, kind, user) —
 * `rereg-dm:sent:<seasonId>:<first|reminder>:<userId>` = {at, error}. The row
 * is CREATED before the DM goes out, so the host cron and the GitHub backup
 * can never both DM the same driver (the key is the primary key).
 *
 * Pure helper (not "use server"): called from /api/cron/push and the admin
 * page/actions.
 */

import { prisma } from "@/lib/prisma";
import { sendDirectMessage } from "@/lib/discord-bot";
import { discordIdForUser } from "@/lib/waitlist";
import { discordTimestamp } from "@/lib/timezone";
import { IRLM_ARCHIVE_PREFIX } from "@/lib/irlm-archive";

const CONFIG_PREFIX = "rereg-dm:";
const SENT_PREFIX = "rereg-dm:sent:";
/** Spread the wave out: Discord dislikes a bot opening many DMs at once. */
const MAX_DMS_PER_RUN = 15;
/** Drivers of this many seasons before the open one are asked back. */
export const SOURCE_SEASONS = 2;

export type ReregKind = "first" | "reminder";

export type ReregConfig = {
  enabled: boolean;
  /** Days after registration opened before the first DM goes out. */
  delayDays: number;
  /** Reminder this many days before the first round; 0 = no reminder. */
  reminderDaysBefore: number;
  text: string;
  reminderText: string;
};

export const DEFAULT_REREG_TEXT =
  "Hallo {name}! 👋\n\nDie Anmeldung für die **{season}** der **{league}** ist offen — Start ist am {start}. " +
  "Du bist in den letzten Saisons bei uns mitgefahren und wir würden uns sehr freuen, dich wieder im Grid zu sehen!\n\n" +
  "👉 Hier geht's zur Anmeldung: {link}\n\nBis bald auf der Strecke! 🏁\nDein CAS-Team";

export const DEFAULT_REREG_REMINDER_TEXT =
  "Hallo {name}, kurze Erinnerung: Die **{season}** der **{league}** startet am {start} — " +
  "{count} Fahrer sind schon angemeldet. Bist du auch dabei? 🏁\n\n👉 {link}";

export const DEFAULT_REREG_CONFIG: ReregConfig = {
  enabled: false,
  delayDays: 7,
  reminderDaysBefore: 3,
  text: DEFAULT_REREG_TEXT,
  reminderText: DEFAULT_REREG_REMINDER_TEXT,
};

const DAY_MS = 24 * 60 * 60 * 1000;

export async function loadReregConfig(leagueId: string): Promise<ReregConfig> {
  const row = await prisma.appSetting.findUnique({ where: { key: CONFIG_PREFIX + leagueId } });
  if (!row) return { ...DEFAULT_REREG_CONFIG };
  try {
    const c = JSON.parse(row.value) as Partial<ReregConfig>;
    return {
      enabled: c.enabled === true,
      delayDays: Number.isFinite(c.delayDays) ? Number(c.delayDays) : DEFAULT_REREG_CONFIG.delayDays,
      reminderDaysBefore: Number.isFinite(c.reminderDaysBefore)
        ? Number(c.reminderDaysBefore)
        : DEFAULT_REREG_CONFIG.reminderDaysBefore,
      text: c.text?.trim() ? c.text : DEFAULT_REREG_TEXT,
      reminderText: c.reminderText?.trim() ? c.reminderText : DEFAULT_REREG_REMINDER_TEXT,
    };
  } catch {
    return { ...DEFAULT_REREG_CONFIG };
  }
}

export async function saveReregConfig(leagueId: string, c: ReregConfig): Promise<void> {
  const key = CONFIG_PREFIX + leagueId;
  const value = JSON.stringify(c);
  await prisma.appSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
}

export function renderReregText(
  template: string,
  v: { name: string; league: string; season: string; start: string; link: string; count: number }
): string {
  return template
    .replaceAll("{name}", v.name)
    .replaceAll("{league}", v.league)
    .replaceAll("{season}", v.season)
    .replaceAll("{start}", v.start)
    .replaceAll("{link}", v.link)
    .replaceAll("{count}", String(v.count))
    .slice(0, 1900);
}

const siteUrl = () => process.env.NEXT_PUBLIC_SITE_URL ?? "https://league.simracing-hub.com";

export type ReregRecipient = {
  userId: string;
  name: string;
  /** Season label(s) the driver raced in, e.g. "14th Season". */
  fromSeasons: string[];
  first: { at: string; error: string | null } | null;
  reminder: { at: string; error: string | null } | null;
};

export type ReregPlan = {
  season: { id: string; name: string; year: number; label: string };
  sourceSeasons: { id: string; name: string }[];
  /** Registration opened = the season's first registration (null = none yet). */
  openedAt: Date | null;
  firstDueAt: Date | null;
  firstRoundAt: Date | null;
  reminderDueAt: Date | null;
  registeredCount: number;
  link: string;
  start: string;
  /** Not registered for the open season yet. */
  recipients: ReregRecipient[];
};

/** Who would be (or was) asked back for each OPEN_REGISTRATION solo season. */
export async function buildReregPlans(leagueId: string, config: ReregConfig): Promise<ReregPlan[]> {
  const league = await prisma.league.findUnique({
    where: { id: leagueId },
    select: { slug: true, name: true },
  });
  if (!league) return [];
  const seasons = await prisma.season.findMany({
    // Archived seasons stay in: a finished season is usually archived, and its
    // drivers are exactly the ones to ask back. Only the OPEN season must not be.
    where: { leagueId, NOT: { id: { startsWith: IRLM_ARCHIVE_PREFIX } } },
    select: { id: true, name: true, year: true, status: true, createdAt: true, teamRegistration: true, isArchived: true },
    orderBy: { createdAt: "desc" },
  });
  const plans: ReregPlan[] = [];
  for (const season of seasons) {
    if (season.status !== "OPEN_REGISTRATION" || season.teamRegistration || season.isArchived) continue;
    const sources = seasons
      .filter(
        (s) =>
          s.createdAt < season.createdAt &&
          (s.status === "ACTIVE" || s.status === "COMPLETED" || s.status === "PAUSED")
      )
      .slice(0, SOURCE_SEASONS);

    const [regsNow, firstReg, firstRound, sourceRegs, sentRows] = await Promise.all([
      prisma.registration.findMany({
        where: { seasonId: season.id },
        select: { userId: true, status: true, waitlistedAt: true, isTeamManager: true },
      }),
      prisma.registration.findFirst({
        where: { seasonId: season.id },
        orderBy: { createdAt: "asc" },
        select: { createdAt: true },
      }),
      prisma.round.findFirst({
        where: { seasonId: season.id },
        orderBy: { startsAt: "asc" },
        select: { startsAt: true },
      }),
      prisma.registration.findMany({
        where: {
          seasonId: { in: sources.map((s) => s.id) },
          status: "APPROVED",
          isTeamManager: false,
          excludedAt: null,
        },
        select: {
          userId: true,
          seasonId: true,
          user: { select: { name: true, firstName: true, lastName: true } },
        },
      }),
      prisma.appSetting.findMany({ where: { key: { startsWith: `${SENT_PREFIX}${season.id}:` } } }),
    ]);

    const alreadyIn = new Set(regsNow.map((r) => r.userId)); // any status, incl. withdrawn
    const registeredCount = regsNow.filter(
      (r) => (r.status === "APPROVED" || r.status === "PENDING") && !r.waitlistedAt && !r.isTeamManager
    ).length;
    const sent = new Map<string, { at: string; error: string | null }>();
    for (const row of sentRows) {
      try {
        const v = JSON.parse(row.value) as { at: string; error?: string | null };
        sent.set(row.key.slice(`${SENT_PREFIX}${season.id}:`.length), { at: v.at, error: v.error ?? null });
      } catch {
        /* ignore */
      }
    }
    const seasonName = new Map(sources.map((s) => [s.id, s.name]));
    const byUser = new Map<string, ReregRecipient>();
    for (const r of sourceRegs) {
      if (alreadyIn.has(r.userId)) continue;
      const u = r.user;
      const name = [u.firstName, u.lastName].filter(Boolean).join(" ").trim() || u.name || "Fahrer";
      const rec =
        byUser.get(r.userId) ??
        {
          userId: r.userId,
          name,
          fromSeasons: [],
          first: sent.get(`first:${r.userId}`) ?? null,
          reminder: sent.get(`reminder:${r.userId}`) ?? null,
        };
      const label = seasonName.get(r.seasonId) ?? "";
      if (!rec.fromSeasons.includes(label)) rec.fromSeasons.push(label);
      byUser.set(r.userId, rec);
    }

    const openedAt = firstReg?.createdAt ?? null;
    const firstRoundAt = firstRound?.startsAt ?? null;
    plans.push({
      season: { id: season.id, name: season.name, year: season.year, label: season.name },
      sourceSeasons: sources.map((s) => ({ id: s.id, name: s.name })),
      openedAt,
      firstDueAt: openedAt ? new Date(openedAt.getTime() + config.delayDays * DAY_MS) : null,
      firstRoundAt,
      reminderDueAt:
        firstRoundAt && config.reminderDaysBefore > 0
          ? new Date(firstRoundAt.getTime() - config.reminderDaysBefore * DAY_MS)
          : null,
      registeredCount,
      link: `${siteUrl()}/leagues/${league.slug}/seasons/${season.id}/register`,
      start: firstRoundAt ? `<t:${discordTimestamp(firstRoundAt)}:D>` : "bald",
      recipients: [...byUser.values()].sort((a, b) => a.name.localeCompare(b.name)),
    });
  }
  return plans;
}

/** Claim + send one DM. Returns false when another run already claimed it. */
async function sendOne(
  seasonId: string,
  kind: ReregKind,
  userId: string,
  content: string
): Promise<{ claimed: boolean; error: string | null }> {
  const key = `${SENT_PREFIX}${seasonId}:${kind}:${userId}`;
  try {
    await prisma.appSetting.create({
      data: { key, value: JSON.stringify({ at: new Date().toISOString(), error: "sending" }) },
    });
  } catch {
    return { claimed: false, error: null };
  }
  let error: string | null = null;
  const discordId = await discordIdForUser(userId);
  if (!discordId) error = "no Discord account";
  else {
    const res = await sendDirectMessage(discordId, { content, allowed_mentions: { parse: [] } });
    if (!res.ok) error = `Discord ${res.status}: ${res.body.slice(0, 120)}`;
  }
  await prisma.appSetting.update({
    where: { key },
    data: { value: JSON.stringify({ at: new Date().toISOString(), error }) },
  });
  return { claimed: true, error };
}

/** Cron entry (every 10 min from /api/cron/push). */
export async function sendReregisterDms(now: Date): Promise<{ sent: number; failed: number }> {
  let sent = 0;
  let failed = 0;
  let budget = MAX_DMS_PER_RUN;
  const rows = await prisma.appSetting.findMany({
    where: { key: { startsWith: CONFIG_PREFIX, not: { startsWith: SENT_PREFIX } } },
    select: { key: true },
  });
  for (const row of rows) {
    if (budget <= 0) break;
    const leagueId = row.key.slice(CONFIG_PREFIX.length);
    const config = await loadReregConfig(leagueId);
    if (!config.enabled) continue;
    const league = await prisma.league.findUnique({ where: { id: leagueId }, select: { name: true } });
    if (!league) continue;
    for (const plan of await buildReregPlans(leagueId, config)) {
      if (plan.firstRoundAt && now >= plan.firstRoundAt) continue; // season under way
      const firstDue = plan.firstDueAt != null && now >= plan.firstDueAt;
      const reminderDue = plan.reminderDueAt != null && now >= plan.reminderDueAt;
      for (const r of plan.recipients) {
        if (budget <= 0) break;
        let kind: ReregKind | null = null;
        if (!r.first && firstDue) kind = "first";
        else if (
          r.first &&
          !r.first.error &&
          !r.reminder &&
          reminderDue &&
          // never two DMs within two days
          now.getTime() - new Date(r.first.at).getTime() >= 2 * DAY_MS
        )
          kind = "reminder";
        if (!kind) continue;
        const content = renderReregText(kind === "first" ? config.text : config.reminderText, {
          name: r.name,
          league: league.name,
          season: plan.season.label,
          start: plan.start,
          link: plan.link,
          count: plan.registeredCount,
        });
        const res = await sendOne(plan.season.id, kind, r.userId, content);
        if (!res.claimed) continue;
        budget--;
        if (res.error) failed++;
        else sent++;
      }
    }
  }
  return { sent, failed };
}

/** Admin "send me a test" — the first DM, rendered for the admin themself. */
export async function sendReregTestDm(
  leagueId: string,
  adminUserId: string,
  kind: ReregKind
): Promise<string | null> {
  const config = await loadReregConfig(leagueId);
  const league = await prisma.league.findUnique({ where: { id: leagueId }, select: { name: true } });
  const plan = (await buildReregPlans(leagueId, config))[0];
  const me = await prisma.user.findUnique({
    where: { id: adminUserId },
    select: { name: true, firstName: true, lastName: true },
  });
  const discordId = await discordIdForUser(adminUserId);
  if (!discordId) return "Your account has no Discord id.";
  const content =
    "🧪 *Test — so sieht die Nachricht für die Fahrer aus:*\n\n" +
    renderReregText(kind === "first" ? config.text : config.reminderText, {
      name: [me?.firstName, me?.lastName].filter(Boolean).join(" ") || me?.name || "Fahrer",
      league: league?.name ?? "",
      season: plan?.season.label ?? "Saison",
      start: plan?.start ?? "bald",
      link: plan?.link ?? siteUrl(),
      count: plan?.registeredCount ?? 0,
    });
  const res = await sendDirectMessage(discordId, { content, allowed_mentions: { parse: [] } });
  return res.ok ? null : `Discord ${res.status}: ${res.body.slice(0, 160)}`;
}
