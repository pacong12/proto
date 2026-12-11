/**
 * goton's community space: one public chat room and a discussion board (topics with replies).
 * Anyone can read; posting needs a wallet session (POST /api/auth/session). Moderators are team
 * wallets configured on the server.
 */

/** Chat message length, in characters. */
export const COMMUNITY_MESSAGE_MAX = 500;
/** Discussion topic title and body, and reply lengths, in characters. */
export const COMMUNITY_TOPIC_TITLE_MIN = 3;
export const COMMUNITY_TOPIC_TITLE_MAX = 120;
export const COMMUNITY_TOPIC_BODY_MAX = 4000;
export const COMMUNITY_REPLY_MAX = 2000;
/** Longest mute a moderator can set, in minutes (30 days). */
export const COMMUNITY_MUTE_MAX_MINUTES = 30 * 24 * 60;

export interface CommunityAuthor {
  address: string;
  /** The wallet's goton username, when it has one. */
  handle: string | null;
  /** Whether the wallet is a goton moderator (shown as a badge). */
  moderator: boolean;
}

export interface CommunityMessage {
  id: number;
  author: CommunityAuthor;
  content: string;
  createdAt: number;
}

export interface CommunityTopic {
  id: number;
  author: CommunityAuthor;
  title: string;
  body: string;
  replyCount: number;
  createdAt: number;
  /** The newest reply's time, or createdAt when there is none: topics sort by it. */
  lastActivityAt: number;
}

export interface CommunityReply {
  id: number;
  topicId: number;
  author: CommunityAuthor;
  content: string;
  createdAt: number;
}

export interface CommunityTopicDetail {
  topic: CommunityTopic;
  replies: CommunityReply[];
}

/** What the viewer may do: shown so the UI can hide actions it would refuse. */
export interface CommunityViewer {
  address: string;
  moderator: boolean;
  /** Millisecond timestamp until which the wallet cannot post, or null. */
  mutedUntil: number | null;
}

const LINK_PATTERN =
  /(https?:\/\/|www\.|\bt\.me\/|\bdiscord\.gg\/|\b[a-z0-9-]+\.(com|io|xyz|fun|net|org|app|gg|co|me|finance|link|site|online|top|vip|cc|ly)\b)/gi;
const ALLOWED_LINK = /^(https?:\/\/)?(www\.)?((docs|app)\.)?goton\.fun\b/i;

/**
 * True when the text contains a link to anywhere but goton.fun. Links are how scams spread in
 * open chats, so community posts may only link to goton itself.
 */
export function containsForeignLink(text: string): boolean {
  for (const match of text.matchAll(LINK_PATTERN)) {
    const rest = text.slice(match.index ?? 0);
    if (!ALLOWED_LINK.test(rest)) return true;
  }
  return false;
}

/** Collapses runs of blank lines and trims; returns the text the server stores. */
export function normalizeCommunityText(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
