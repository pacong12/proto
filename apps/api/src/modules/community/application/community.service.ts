import {
  COMMUNITY_MESSAGE_MAX,
  COMMUNITY_MUTE_MAX_MINUTES,
  COMMUNITY_REPLY_MAX,
  COMMUNITY_TOPIC_BODY_MAX,
  COMMUNITY_TOPIC_TITLE_MAX,
  COMMUNITY_TOPIC_TITLE_MIN,
  containsForeignLink,
  isAddress,
  normalizeCommunityText,
  type CommunityAuthor,
  type CommunityMessage,
  type CommunityReply,
  type CommunityTopic,
  type CommunityTopicDetail,
  type CommunityViewer,
} from '@goton/shared-types';
import { AppError, NotFoundError } from '../../../core/errors';
import type { CachePort } from '../../../core/ports/cache.port';
import type {
  CommunityReportKind,
  CommunityStorePort,
  StoredAuthor,
  StoredMessage,
  StoredReply,
  StoredTopic,
} from './community-store.port';

/** Per-wallet posting limits: `max` posts per `windowMs`. */
const LIMITS = {
  message: [
    { max: 1, windowMs: 2_000 },
    { max: 20, windowMs: 60_000 },
  ],
  topic: [{ max: 3, windowMs: 60 * 60_000 }],
  reply: [
    { max: 1, windowMs: 5_000 },
    { max: 30, windowMs: 60 * 60_000 },
  ],
  report: [{ max: 20, windowMs: 60 * 60_000 }],
} as const;

export const COMMUNITY_PAGE_MAX = 100;

/**
 * Rules of the community space: who may post, what a post may contain, and moderation. Callers
 * pass an already verified wallet (the route checks the session).
 */
export class CommunityService {
  private readonly moderators: Set<string>;
  private readonly topicListeners = new Set<(topic: CommunityTopic) => void>();

  constructor(
    private readonly store: CommunityStorePort,
    private readonly cache: CachePort,
    moderators: Iterable<string>,
    private readonly now: () => number = Date.now,
  ) {
    this.moderators = new Set(
      [...moderators].map((a) => a.trim().toLowerCase()).filter((a) => isAddress(a)),
    );
  }

  isModerator(address: string): boolean {
    return this.moderators.has(address.toLowerCase());
  }

  viewer(address: string): CommunityViewer {
    if (!isAddress(address)) throw new AppError('INVALID_ADDRESS', 'A wallet address is required');
    return {
      address: address.toLowerCase(),
      moderator: this.isModerator(address),
      mutedUntil: this.store.mutedUntil(address, this.now()),
    };
  }

  messages(query: { after?: number | null; before?: number | null; limit?: number }) {
    const limit = clampLimit(query.limit);
    const rows =
      query.before != null
        ? this.store.listMessagesBefore(query.before, limit)
        : this.store.listMessages(query.after ?? null, limit);
    return rows.map((m) => this.message(m));
  }

  async postMessage(author: string, content: string): Promise<CommunityMessage> {
    const text = this.checkText(content, 1, COMMUNITY_MESSAGE_MAX, 'Message');
    await this.checkCanPost(author, 'message');
    return this.message(this.store.addMessage(author, text, this.now()));
  }

  topics(query: { offset?: number; limit?: number }): CommunityTopic[] {
    const offset = Math.max(0, Math.floor(query.offset ?? 0));
    return this.store.listTopics(offset, clampLimit(query.limit)).map((t) => this.topic(t));
  }

  topicDetail(id: number): CommunityTopicDetail {
    const topic = this.store.getTopic(id);
    if (!topic) throw new NotFoundError('Topic not found', 'TOPIC_NOT_FOUND');
    return {
      topic: this.topic(topic),
      replies: this.store.listReplies(id).map((r) => this.reply(r)),
    };
  }

  async postTopic(author: string, title: string, body: string): Promise<CommunityTopic> {
    const cleanTitle = this.checkText(
      title.replace(/\s+/g, ' '),
      COMMUNITY_TOPIC_TITLE_MIN,
      COMMUNITY_TOPIC_TITLE_MAX,
      'Title',
    );
    const cleanBody = this.checkText(body, 1, COMMUNITY_TOPIC_BODY_MAX, 'Topic');
    await this.checkCanPost(author, 'topic');
    const topic = this.topic(this.store.addTopic(author, cleanTitle, cleanBody, this.now()));
    for (const listener of this.topicListeners) {
      try {
        listener(topic);
      } catch {
        // A broken subscriber (the Telegram bot, say) must never fail the post.
      }
    }
    return topic;
  }

  /** Calls `listener` with every new discussion topic; returns a function that unsubscribes. */
  onTopicCreated(listener: (topic: CommunityTopic) => void): () => void {
    this.topicListeners.add(listener);
    return () => {
      this.topicListeners.delete(listener);
    };
  }

  async postReply(author: string, topicId: number, content: string): Promise<CommunityReply> {
    const text = this.checkText(content, 1, COMMUNITY_REPLY_MAX, 'Reply');
    if (!this.store.getTopic(topicId)) {
      throw new NotFoundError('Topic not found', 'TOPIC_NOT_FOUND');
    }
    await this.checkCanPost(author, 'reply');
    const reply = this.store.addReply(topicId, author, text, this.now());
    if (!reply) throw new NotFoundError('Topic not found', 'TOPIC_NOT_FOUND');
    return this.reply(reply);
  }

  async report(reporter: string, kind: CommunityReportKind, targetId: number): Promise<boolean> {
    if (!this.store.exists(kind, targetId)) {
      throw new NotFoundError('Nothing to report', 'REPORT_TARGET_NOT_FOUND');
    }
    await this.rateLimit(reporter, 'report');
    return this.store.report(kind, targetId, reporter, this.now());
  }

  /** GRC-04: deletes everything the wallet wrote in the community; returns the number of rows. */
  eraseAuthor(address: string): number {
    return this.store.eraseAuthor(address);
  }

  /** Moderators only: removes a message, topic (with its replies hidden) or reply. */
  remove(moderator: string, kind: CommunityReportKind, id: number): void {
    this.requireModerator(moderator);
    const now = this.now();
    const removed =
      kind === 'message'
        ? this.store.removeMessage(id, now)
        : kind === 'topic'
          ? this.store.removeTopic(id, now)
          : this.store.removeReply(id, now);
    if (!removed) throw new NotFoundError('Already removed or not found', 'NOT_FOUND');
  }

  /** Moderators only: mutes a wallet for `minutes` (0 unmutes). Moderators cannot be muted. */
  mute(moderator: string, target: string, minutes: number): number | null {
    this.requireModerator(moderator);
    if (!isAddress(target)) throw new AppError('INVALID_ADDRESS', 'A wallet address is required');
    if (this.isModerator(target)) {
      throw new AppError('CANNOT_MUTE_MODERATOR', 'Moderators cannot be muted', 400);
    }
    if (!Number.isFinite(minutes) || minutes < 0 || minutes > COMMUNITY_MUTE_MAX_MINUTES) {
      throw new AppError(
        'INVALID_DURATION',
        `Mute length must be 0 to ${COMMUNITY_MUTE_MAX_MINUTES} minutes`,
        400,
      );
    }
    if (minutes === 0) {
      this.store.unmute(target);
      return null;
    }
    const now = this.now();
    const until = now + Math.round(minutes) * 60_000;
    this.store.mute(target, until, moderator, now);
    return until;
  }

  private requireModerator(address: string): void {
    if (!this.isModerator(address)) {
      throw new AppError('NOT_MODERATOR', 'Only goton moderators can do this', 403);
    }
  }

  private checkText(raw: string, min: number, max: number, label: string): string {
    const text = normalizeCommunityText(String(raw ?? ''));
    if (text.length < min || text.length > max) {
      throw new AppError('INVALID_LENGTH', `${label} must be ${min} to ${max} characters`, 400);
    }
    if (containsForeignLink(text)) {
      throw new AppError('LINKS_NOT_ALLOWED', 'Links to other sites are not allowed', 400);
    }
    return text;
  }

  private async checkCanPost(author: string, kind: keyof typeof LIMITS): Promise<void> {
    const until = this.store.mutedUntil(author, this.now());
    if (until !== null) {
      throw new AppError(
        'MUTED',
        `This wallet is muted until ${new Date(until).toISOString()}`,
        403,
      );
    }
    await this.rateLimit(author, kind);
  }

  private async rateLimit(author: string, kind: keyof typeof LIMITS): Promise<void> {
    for (const { max, windowMs } of LIMITS[kind]) {
      const key = `community:${kind}:${windowMs}:${author.toLowerCase()}`;
      const count = await this.cache.increment(key, windowMs);
      if (count > max) {
        throw new AppError('SLOW_DOWN', 'You are posting too fast, wait a moment', 429);
      }
    }
  }

  private author(a: StoredAuthor): CommunityAuthor {
    return { address: a.address, handle: a.handle, moderator: this.isModerator(a.address) };
  }

  private message(m: StoredMessage): CommunityMessage {
    return { ...m, author: this.author(m.author) };
  }

  private topic(t: StoredTopic): CommunityTopic {
    return { ...t, author: this.author(t.author) };
  }

  private reply(r: StoredReply): CommunityReply {
    return { ...r, author: this.author(r.author) };
  }
}

function clampLimit(limit: number | undefined): number {
  if (limit === undefined || !Number.isFinite(limit)) return 50;
  return Math.min(COMMUNITY_PAGE_MAX, Math.max(1, Math.floor(limit)));
}
