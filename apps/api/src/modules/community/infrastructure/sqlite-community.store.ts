import type { Database } from 'bun:sqlite';
import type { SqliteDatabase } from '../../../core/sqlite/sqlite-database';
import type {
  CommunityReportKind,
  CommunityStorePort,
  StoredMessage,
  StoredReply,
  StoredTopic,
} from '../application/community-store.port';

interface MessageRow {
  id: number;
  author: string;
  handle: string | null;
  content: string;
  created_at: number;
}

interface TopicRow {
  id: number;
  author: string;
  handle: string | null;
  title: string;
  body: string;
  reply_count: number;
  created_at: number;
  last_activity_at: number;
}

interface ReplyRow {
  id: number;
  topic_id: number;
  author: string;
  handle: string | null;
  content: string;
  created_at: number;
}

const TABLE: Record<CommunityReportKind, string> = {
  message: 'community_messages',
  topic: 'community_topics',
  reply: 'community_replies',
};

const toMessage = (r: MessageRow): StoredMessage => ({
  id: r.id,
  author: { address: r.author.toLowerCase(), handle: r.handle },
  content: r.content,
  createdAt: r.created_at,
});

const toTopic = (r: TopicRow): StoredTopic => ({
  id: r.id,
  author: { address: r.author.toLowerCase(), handle: r.handle },
  title: r.title,
  body: r.body,
  replyCount: r.reply_count,
  createdAt: r.created_at,
  lastActivityAt: r.last_activity_at,
});

const toReply = (r: ReplyRow): StoredReply => ({
  id: r.id,
  topicId: r.topic_id,
  author: { address: r.author.toLowerCase(), handle: r.handle },
  content: r.content,
  createdAt: r.created_at,
});

/** Community chat, topics and replies in the API's SQLite database. */
export class SqliteCommunityStore implements CommunityStorePort {
  private readonly db: Database;

  constructor(private readonly database: SqliteDatabase) {
    this.db = database.db;
  }

  listMessages(after: number | null, limit: number): StoredMessage[] {
    const select = `SELECT m.id, m.author, h.handle, m.content, m.created_at
      FROM community_messages m LEFT JOIN handles h ON h.address = m.author
      WHERE m.deleted_at IS NULL`;
    if (after === null) {
      const rows = this.db
        .prepare(`${select} ORDER BY m.id DESC LIMIT ?`)
        .all(limit) as MessageRow[];
      return rows.reverse().map(toMessage);
    }
    const rows = this.db
      .prepare(`${select} AND m.id > ? ORDER BY m.id ASC LIMIT ?`)
      .all(after, limit) as MessageRow[];
    return rows.map(toMessage);
  }

  listMessagesBefore(before: number, limit: number): StoredMessage[] {
    const rows = this.db
      .prepare(
        `SELECT m.id, m.author, h.handle, m.content, m.created_at
         FROM community_messages m LEFT JOIN handles h ON h.address = m.author
         WHERE m.deleted_at IS NULL AND m.id < ? ORDER BY m.id DESC LIMIT ?`,
      )
      .all(before, limit) as MessageRow[];
    return rows.reverse().map(toMessage);
  }

  addMessage(author: string, content: string, now: number): StoredMessage {
    const res = this.db
      .prepare(`INSERT INTO community_messages (author, content, created_at) VALUES (?, ?, ?)`)
      .run(author.toLowerCase(), content, now);
    return this.messageById(Number(res.lastInsertRowid)) as StoredMessage;
  }

  private messageById(id: number): StoredMessage | null {
    const row = this.db
      .prepare(
        `SELECT m.id, m.author, h.handle, m.content, m.created_at
         FROM community_messages m LEFT JOIN handles h ON h.address = m.author
         WHERE m.id = ? AND m.deleted_at IS NULL`,
      )
      .get(id) as MessageRow | null;
    return row ? toMessage(row) : null;
  }

  removeMessage(id: number, now: number): boolean {
    return this.softDelete('community_messages', id, now);
  }

  listTopics(offset: number, limit: number): StoredTopic[] {
    const rows = this.db
      .prepare(
        `SELECT t.id, t.author, h.handle, t.title, t.body, t.reply_count, t.created_at,
                t.last_activity_at
         FROM community_topics t LEFT JOIN handles h ON h.address = t.author
         WHERE t.deleted_at IS NULL
         ORDER BY t.last_activity_at DESC, t.id DESC LIMIT ? OFFSET ?`,
      )
      .all(limit, offset) as TopicRow[];
    return rows.map(toTopic);
  }

  getTopic(id: number): StoredTopic | null {
    const row = this.db
      .prepare(
        `SELECT t.id, t.author, h.handle, t.title, t.body, t.reply_count, t.created_at,
                t.last_activity_at
         FROM community_topics t LEFT JOIN handles h ON h.address = t.author
         WHERE t.id = ? AND t.deleted_at IS NULL`,
      )
      .get(id) as TopicRow | null;
    return row ? toTopic(row) : null;
  }

  addTopic(author: string, title: string, body: string, now: number): StoredTopic {
    const res = this.db
      .prepare(
        `INSERT INTO community_topics (author, title, body, created_at, last_activity_at)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run(author.toLowerCase(), title, body, now, now);
    return this.getTopic(Number(res.lastInsertRowid)) as StoredTopic;
  }

  removeTopic(id: number, now: number): boolean {
    return this.softDelete('community_topics', id, now);
  }

  listReplies(topicId: number): StoredReply[] {
    const rows = this.db
      .prepare(
        `SELECT r.id, r.topic_id, r.author, h.handle, r.content, r.created_at
         FROM community_replies r LEFT JOIN handles h ON h.address = r.author
         WHERE r.topic_id = ? AND r.deleted_at IS NULL ORDER BY r.id ASC`,
      )
      .all(topicId) as ReplyRow[];
    return rows.map(toReply);
  }

  addReply(topicId: number, author: string, content: string, now: number): StoredReply | null {
    return this.database.runInTransaction(() => {
      if (!this.getTopic(topicId)) return null;
      const res = this.db
        .prepare(
          `INSERT INTO community_replies (topic_id, author, content, created_at) VALUES (?, ?, ?, ?)`,
        )
        .run(topicId, author.toLowerCase(), content, now);
      this.db
        .prepare(
          `UPDATE community_topics SET reply_count = reply_count + 1, last_activity_at = ?
           WHERE id = ?`,
        )
        .run(now, topicId);
      const row = this.db
        .prepare(
          `SELECT r.id, r.topic_id, r.author, h.handle, r.content, r.created_at
           FROM community_replies r LEFT JOIN handles h ON h.address = r.author WHERE r.id = ?`,
        )
        .get(Number(res.lastInsertRowid)) as ReplyRow;
      return toReply(row);
    });
  }

  removeReply(id: number, now: number): boolean {
    return this.database.runInTransaction(() => {
      const row = this.db
        .prepare(`SELECT topic_id FROM community_replies WHERE id = ? AND deleted_at IS NULL`)
        .get(id) as { topic_id: number } | null;
      if (!row) return false;
      this.softDelete('community_replies', id, now);
      this.db
        .prepare(`UPDATE community_topics SET reply_count = MAX(0, reply_count - 1) WHERE id = ?`)
        .run(row.topic_id);
      return true;
    });
  }

  private softDelete(table: string, id: number, now: number): boolean {
    const res = this.db
      .prepare(`UPDATE ${table} SET deleted_at = ? WHERE id = ? AND deleted_at IS NULL`)
      .run(now, id);
    return res.changes > 0;
  }

  mutedUntil(address: string, now: number): number | null {
    const row = this.db
      .prepare(`SELECT muted_until FROM community_mutes WHERE address = ?`)
      .get(address.toLowerCase()) as { muted_until: number } | null;
    return row && row.muted_until > now ? row.muted_until : null;
  }

  mute(address: string, until: number, by: string, now: number): void {
    this.db
      .prepare(
        `INSERT OR REPLACE INTO community_mutes (address, muted_until, muted_by, created_at)
         VALUES (?, ?, ?, ?)`,
      )
      .run(address.toLowerCase(), until, by.toLowerCase(), now);
  }

  unmute(address: string): void {
    this.db.prepare(`DELETE FROM community_mutes WHERE address = ?`).run(address.toLowerCase());
  }

  report(kind: CommunityReportKind, targetId: number, reporter: string, now: number): boolean {
    const res = this.db
      .prepare(
        `INSERT OR IGNORE INTO community_reports (kind, target_id, reporter, created_at)
         VALUES (?, ?, ?, ?)`,
      )
      .run(kind, targetId, reporter.toLowerCase(), now);
    return res.changes > 0;
  }

  exists(kind: CommunityReportKind, targetId: number): boolean {
    const row = this.db
      .prepare(`SELECT 1 AS ok FROM ${TABLE[kind]} WHERE id = ? AND deleted_at IS NULL`)
      .get(targetId) as { ok: number } | null;
    return row != null;
  }

  eraseAuthor(address: string): number {
    const user = address.toLowerCase();
    return this.database.runInTransaction(() => {
      // Replies the wallet wrote under others' topics lower those topics' counts.
      this.db
        .prepare(
          `UPDATE community_topics SET reply_count = MAX(0, reply_count - (
             SELECT COUNT(*) FROM community_replies r
             WHERE r.topic_id = community_topics.id AND r.author = ? AND r.deleted_at IS NULL))
           WHERE author != ?`,
        )
        .run(user, user);
      const ownTopics = this.db
        .prepare(`SELECT id FROM community_topics WHERE author = ?`)
        .all(user) as { id: number }[];
      let removed = 0;
      for (const { id } of ownTopics) {
        removed += this.db
          .prepare(`DELETE FROM community_replies WHERE topic_id = ?`)
          .run(id).changes;
      }
      for (const table of ['community_messages', 'community_topics', 'community_replies']) {
        removed += this.db.prepare(`DELETE FROM ${table} WHERE author = ?`).run(user).changes;
      }
      this.db.prepare(`DELETE FROM community_reports WHERE reporter = ?`).run(user);
      return removed;
    });
  }
}
