/**
 * Post a per-round Twitch stream announcement to Discord. Idempotent via
 * StreamAnnouncement.postedAt + discordMessageId. Mirrors notify-rsvp.ts.
 */

import { prisma } from "@/lib/prisma";
import { postBotMessage, editBotMessage, type MessagePayload } from "@/lib/discord-bot";
import { buildStreamEmbed } from "@/lib/discord-stream-embed";
import { resolveLogoUrl } from "@/lib/discord-rsvp-embed";
import { resolveStreamTwitchUrl } from "@/lib/stream-twitch-url";

export type PostStreamResult =
  | { ok: true; messageId: string }
  | {
      ok: false;
      reason:
        | "no-announcement"
        | "already-posted"
        | "no-channel"
        | "no-poster"
        | "too-early";
    }
  | {
      ok: false;
      reason: "post-failed";
      discordStatus: number;
      discordBody: string;
    };

export async function postStreamAnnouncement(
  roundId: string,
  opts?: { force?: boolean }
): Promise<PostStreamResult> {
  const round = await prisma.round.findUnique({
    where: { id: roundId },
    include: {
      season: { include: { league: true } },
      streamAnnouncement: true,
    },
  });
  if (!round || !round.streamAnnouncement) {
    return { ok: false, reason: "no-announcement" };
  }
  const a = round.streamAnnouncement;
  if (a.postedAt && !opts?.force) {
    return { ok: false, reason: "already-posted" };
  }

  const channelId = round.season.league.discordStreamChannelId;
  if (!channelId) return { ok: false, reason: "no-channel" };

  if (!opts?.force && new Date() < a.scheduledAt) {
    return { ok: false, reason: "too-early" };
  }
  if (!a.posterBlobUrl) return { ok: false, reason: "no-poster" };

  const twitchUrl = await resolveStreamTwitchUrl(round, a.twitchUrl);

  const payload = buildStreamEmbed({
    leagueName: round.season.league.name,
    leagueLogoUrl: resolveLogoUrl(round.season.league.logoUrl),
    seasonLabel: `${round.season.year} ${round.season.name}`,
    roundNumber: round.roundNumber,
    roundName: round.name,
    track: round.track,
    trackConfig: round.trackConfig,
    startsAt: round.startsAt,
    // No fallback to a.scheduledAt — that is the POSTING time, not the
    // stream time. When streamAt is unset the line is simply omitted.
    scheduledStreamAt: a.streamAt,
    twitchUrl,
    posterImageUrl: a.posterBlobUrl,
    messageText: a.messageText,
    embedColor: round.season.league.discordEmbedColor,
  });

  withDriverRoleMention(payload, round.season.league.discordRsvpRoleId);
  const posted = await postBotMessage(channelId, payload);
  if (!posted.ok) {
    return {
      ok: false,
      reason: "post-failed",
      discordStatus: posted.status,
      discordBody: posted.body,
    };
  }

  await prisma.streamAnnouncement.update({
    where: { id: a.id },
    data: {
      postedAt: new Date(),
      discordChannelId: channelId,
      discordMessageId: posted.data.id,
    },
  });

  return { ok: true, messageId: posted.data.id };
}

/**
 * Edit the already-posted Discord message for a round's stream
 * announcement with the current data. Idempotent — does nothing
 * if the announcement hasn't been posted yet.
 */
export type RefreshStreamResult =
  | { ok: true }
  | {
      ok: false;
      reason: "no-announcement" | "not-posted" | "no-poster";
    }
  | {
      ok: false;
      reason: "edit-failed";
      discordStatus: number;
      discordBody: string;
    };

export async function refreshStreamAnnouncement(
  roundId: string
): Promise<RefreshStreamResult> {
  const round = await prisma.round.findUnique({
    where: { id: roundId },
    include: {
      season: { include: { league: true } },
      streamAnnouncement: true,
    },
  });
  if (!round || !round.streamAnnouncement) {
    return { ok: false, reason: "no-announcement" };
  }
  const a = round.streamAnnouncement;
  if (!a.postedAt || !a.discordChannelId || !a.discordMessageId) {
    return { ok: false, reason: "not-posted" };
  }
  if (!a.posterBlobUrl) return { ok: false, reason: "no-poster" };

  const twitchUrl = await resolveStreamTwitchUrl(round, a.twitchUrl);
  const payload = buildStreamEmbed({
    leagueName: round.season.league.name,
    leagueLogoUrl: resolveLogoUrl(round.season.league.logoUrl),
    seasonLabel: `${round.season.year} ${round.season.name}`,
    roundNumber: round.roundNumber,
    roundName: round.name,
    track: round.track,
    trackConfig: round.trackConfig,
    startsAt: round.startsAt,
    // No fallback to a.scheduledAt — that is the POSTING time, not the
    // stream time. When streamAt is unset the line is simply omitted.
    scheduledStreamAt: a.streamAt,
    twitchUrl,
    posterImageUrl: a.posterBlobUrl,
    messageText: a.messageText,
    embedColor: round.season.league.discordEmbedColor,
  });

  // Keep the @role line on an edit (Discord does not ping again on edits).
  withDriverRoleMention(payload, round.season.league.discordRsvpRoleId);
  const edited = await editBotMessage(
    a.discordChannelId,
    a.discordMessageId,
    payload
  );
  if (!edited.ok) {
    return {
      ok: false,
      reason: "edit-failed",
      discordStatus: edited.status,
      discordBody: edited.body,
    };
  }
  return { ok: true };
}

/**
 * @-mention the league's driver role (League.discordRsvpRoleId, e.g.
 * @WCT-Driver) above the embed — the same role the RSVP post pings.
 * Only that one role may ping (allowed_mentions), never @everyone.
 */
function withDriverRoleMention(payload: MessagePayload, roleId: string | null): void {
  if (!roleId) return;
  payload.content = `<@&${roleId}>${payload.content ? `\n${payload.content}` : ""}`;
  payload.allowed_mentions = { ...(payload.allowed_mentions ?? {}), roles: [roleId] };
}
