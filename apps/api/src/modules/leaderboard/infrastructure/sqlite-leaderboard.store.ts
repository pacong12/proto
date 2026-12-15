import type { Database } from 'bun:sqlite';
import type { SqliteDatabase } from '../../../core/sqlite/sqlite-database';
import type { LeaderboardEntry, LeaderboardStorePort } from '../application/leaderboard.service';

type Row = { wallet: string; value: number; count: number };
const toEntries = (rows: Row[]): LeaderboardEntry[] =>
  rows.map((r) => ({ wallet: r.wallet, value: Number(r.value) || 0, count: Number(r.count) }));

/** Leaderboard queries over indexed trades, tokens and referrals. */
export class SqliteLeaderboardStore implements LeaderboardStorePort {
  private readonly db: Database;
  constructor(database: SqliteDatabase) {
    this.db = database.db;
  }

  async topTraders(sinceMs: number, limit: number): Promise<LeaderboardEntry[]> {
    return toEntries(
      this.db
        .prepare(
          `SELECT LOWER(trader) AS wallet, SUM(CAST(tokenAmount AS REAL) * priceUsd) AS value,
                  COUNT(*) AS count
           FROM trades WHERE timestamp >= ?
           GROUP BY LOWER(trader) ORDER BY value DESC LIMIT ?`,
        )
        .all(sinceMs, limit) as Row[],
    );
  }

  async topCreators(sinceMs: number, limit: number): Promise<LeaderboardEntry[]> {
    return toEntries(
      this.db
        .prepare(
          `SELECT LOWER(k.deployer) AS wallet,
                  SUM(CAST(t.tokenAmount AS REAL) * t.priceUsd) AS value,
                  COUNT(DISTINCT LOWER(k.address)) AS count
           FROM trades t JOIN tokens k ON k.address = t.tokenAddress COLLATE NOCASE
           WHERE t.timestamp >= ?
           GROUP BY LOWER(k.deployer) ORDER BY value DESC LIMIT ?`,
        )
        .all(sinceMs, limit) as Row[],
    );
  }

  async topReferrers(sinceMs: number, minUsd: number, limit: number): Promise<LeaderboardEntry[]> {
    // Token createdAt is stored in ms; older rows in seconds are scaled up.
    const created = `(CASE WHEN k.createdAt < 100000000000 THEN k.createdAt * 1000 ELSE k.createdAt END)`;
    return toEntries(
      this.db
        .prepare(
          `SELECT LOWER(r.referrer) AS wallet, COUNT(*) AS value, COUNT(*) AS count
           FROM referrals r
           WHERE r.created_at >= ?
             AND (
               (SELECT COALESCE(SUM(CAST(t.tokenAmount AS REAL) * t.priceUsd), 0) FROM trades t
                 WHERE t.trader = r.referee COLLATE NOCASE AND t.timestamp >= r.created_at) >= ?
               OR EXISTS (SELECT 1 FROM tokens k WHERE k.deployer = r.referee COLLATE NOCASE
                 AND ${created} >= r.created_at)
             )
           GROUP BY LOWER(r.referrer) ORDER BY value DESC LIMIT ?`,
        )
        .all(sinceMs, minUsd, limit) as Row[],
    );
  }
}
