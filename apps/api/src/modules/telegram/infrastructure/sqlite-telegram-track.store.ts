import type { Database } from 'bun:sqlite';
import type { SqliteDatabase } from '../../../core/sqlite/sqlite-database';
import type { TelegramTrack, TelegramTrackStorePort } from '../application/telegram-bot.service';

/** Groups that asked for a goton token's buy alerts, and the last milestone announced per token. */
export class SqliteTelegramTrackStore implements TelegramTrackStorePort {
  private readonly db: Database;

  constructor(database: SqliteDatabase) {
    this.db = database.db;
    this.db.run(`
      CREATE TABLE IF NOT EXISTS telegram_tracks (
        chat_id TEXT NOT NULL,
        token TEXT NOT NULL COLLATE NOCASE,
        thread_id INTEGER,
        min_usd REAL NOT NULL,
        added_by TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        PRIMARY KEY (chat_id, token)
      );
      CREATE INDEX IF NOT EXISTS idx_telegram_tracks_token ON telegram_tracks(token);
      CREATE TABLE IF NOT EXISTS telegram_milestones (
        token TEXT PRIMARY KEY COLLATE NOCASE,
        milestone INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
    `);
  }

  async addTrack(track: TelegramTrack): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO telegram_tracks (chat_id, token, thread_id, min_usd, added_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(chat_id, token) DO UPDATE SET thread_id = excluded.thread_id,
           min_usd = excluded.min_usd, added_by = excluded.added_by`,
      )
      .run(
        track.chatId,
        track.token.toLowerCase(),
        track.threadId ?? null,
        track.minUsd,
        track.addedBy,
        track.createdAt,
      );
  }

  async removeTrack(chatId: string, token: string): Promise<boolean> {
    const res = this.db
      .prepare(`DELETE FROM telegram_tracks WHERE chat_id = ? AND token = ? COLLATE NOCASE`)
      .run(chatId, token.toLowerCase());
    return Number((res as { changes?: number }).changes ?? 0) > 0;
  }

  async removeChat(chatId: string): Promise<void> {
    this.db.prepare(`DELETE FROM telegram_tracks WHERE chat_id = ?`).run(chatId);
  }

  async listTracks(chatId?: string): Promise<TelegramTrack[]> {
    const rows = (
      chatId
        ? this.db.prepare(`SELECT * FROM telegram_tracks WHERE chat_id = ?`).all(chatId)
        : this.db.prepare(`SELECT * FROM telegram_tracks`).all()
    ) as Array<{
      chat_id: string;
      token: string;
      thread_id: number | null;
      min_usd: number;
      added_by: string;
      created_at: number;
    }>;
    return rows.map((r) => ({
      chatId: r.chat_id,
      token: r.token as `0x${string}`,
      threadId: r.thread_id ?? undefined,
      minUsd: Number(r.min_usd),
      addedBy: r.added_by,
      createdAt: Number(r.created_at),
    }));
  }

  async getMilestone(token: string): Promise<number | null> {
    const row = this.db
      .prepare(`SELECT milestone FROM telegram_milestones WHERE token = ? COLLATE NOCASE`)
      .get(token.toLowerCase()) as { milestone: number } | null;
    return row ? Number(row.milestone) : null;
  }

  async setMilestone(token: string, milestone: number, at: number): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO telegram_milestones (token, milestone, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(token) DO UPDATE SET milestone = excluded.milestone, updated_at = excluded.updated_at`,
      )
      .run(token.toLowerCase(), milestone, at);
  }
}
