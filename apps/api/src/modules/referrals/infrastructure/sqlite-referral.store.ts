import type { Database } from 'bun:sqlite';
import type { SqliteDatabase } from '../../../core/sqlite/sqlite-database';
import type {
  ReferralRaceRow,
  ReferralRewardTrade,
  ReferralStorePort,
} from '../../../core/ports/referral-store.port';

/** First-touch referral attribution, stored off-chain. */
export class SqliteReferralStore implements ReferralStorePort {
  private readonly db: Database;
  constructor(database: SqliteDatabase) {
    this.db = database.db;
  }

  async recordReferral(referee: string, referrer: string, at: number): Promise<boolean> {
    const res = this.db
      .prepare(`INSERT OR IGNORE INTO referrals (referee, referrer, created_at) VALUES (?, ?, ?)`)
      .run(referee.toLowerCase(), referrer.toLowerCase(), at);
    return Number((res as { changes?: number }).changes ?? 0) > 0;
  }

  async getReferrerOf(referee: string): Promise<string | null> {
    const row = this.db
      .prepare(`SELECT referrer FROM referrals WHERE referee = ? COLLATE NOCASE`)
      .get(referee.toLowerCase()) as { referrer: string } | null;
    return row?.referrer ?? null;
  }

  async getReferralStats(
    referrer: string,
    limit = 50,
  ): Promise<{ count: number; referees: Array<{ referee: string; createdAt: number }> }> {
    const count = Number(
      (
        this.db
          .prepare(`SELECT COUNT(*) AS n FROM referrals WHERE referrer = ? COLLATE NOCASE`)
          .get(referrer.toLowerCase()) as { n: number }
      ).n,
    );
    const rows = this.db
      .prepare(
        `SELECT referee, created_at FROM referrals WHERE referrer = ? COLLATE NOCASE
         ORDER BY created_at DESC LIMIT ?`,
      )
      .all(referrer.toLowerCase(), Math.min(limit, 200)) as Array<{
      referee: string;
      created_at: number;
    }>;
    return {
      count,
      referees: rows.map((r) => ({ referee: r.referee, createdAt: Number(r.created_at) })),
    };
  }

  async getAllReferees(referrer: string): Promise<Array<{ referee: string; createdAt: number }>> {
    const rows = this.db
      .prepare(`SELECT referee, created_at FROM referrals WHERE referrer = ? COLLATE NOCASE`)
      .all(referrer.toLowerCase()) as Array<{ referee: string; created_at: number }>;
    return rows.map((r) => ({ referee: r.referee, createdAt: Number(r.created_at) }));
  }

  /**
   * Trades that may earn `referrer` a reward (ADR 004): trades its referees made, and trades in
   * tokens its referees launched after being referred, both within `windowMs` of the referral.
   */
  async getReferralRewardTrades(
    referrer: string,
    windowMs: number,
  ): Promise<ReferralRewardTrade[]> {
    // Token createdAt is stored in ms; older rows in seconds are scaled up.
    const created = `(CASE WHEN k.createdAt < 100000000000 THEN k.createdAt * 1000 ELSE k.createdAt END)`;
    const columns = `r.referee AS referee, r.created_at AS referredAt, t.tokenAddress AS tokenAddress,
      t.poolAddress AS poolAddress, t.trader AS trader, t.wethAmount AS quoteAmount,
      t.tokenAmount AS tokenAmount, t.priceUsd AS priceUsd, t.timestamp AS timestamp,
      k.curve_address AS curveAddress, k.pairedToken AS pairedToken,
      k.poolAddress AS tokenPoolAddress, k.version AS version`;
    const trades = this.db
      .prepare(
        `SELECT 'trade' AS source, ${columns}
         FROM referrals r
         JOIN trades t ON t.trader = r.referee COLLATE NOCASE
         JOIN tokens k ON k.address = t.tokenAddress COLLATE NOCASE
         WHERE r.referrer = ? COLLATE NOCASE
           AND t.timestamp >= r.created_at AND t.timestamp < r.created_at + ?`,
      )
      .all(referrer.toLowerCase(), windowMs) as ReferralRewardTrade[];
    const launches = this.db
      .prepare(
        `SELECT 'launch' AS source, ${columns}
         FROM referrals r
         JOIN tokens k ON k.deployer = r.referee COLLATE NOCASE
         JOIN trades t ON t.tokenAddress = k.address COLLATE NOCASE
         WHERE r.referrer = ? COLLATE NOCASE
           AND ${created} >= r.created_at
           AND t.timestamp >= r.created_at AND t.timestamp < r.created_at + ?`,
      )
      .all(referrer.toLowerCase(), windowMs) as ReferralRewardTrade[];
    return [...trades, ...launches].map((row) => ({
      ...row,
      referredAt: Number(row.referredAt),
      timestamp: Number(row.timestamp),
      priceUsd: Number(row.priceUsd),
    }));
  }

  async listReferrers(): Promise<string[]> {
    const rows = this.db
      .prepare(`SELECT DISTINCT LOWER(referrer) AS referrer FROM referrals`)
      .all() as Array<{ referrer: string }>;
    return rows.map((r) => r.referrer);
  }

  async getReferralRaceRows(startsAt: number, endsAt: number): Promise<ReferralRaceRow[]> {
    // Token createdAt is stored in ms; older rows in seconds are scaled up.
    const created = `(CASE WHEN k.createdAt < 100000000000 THEN k.createdAt * 1000 ELSE k.createdAt END)`;
    const rows = this.db
      .prepare(
        `SELECT r.referrer AS referrer, r.referee AS referee,
           COALESCE((
             SELECT SUM((CAST(t.tokenAmount AS REAL) / 1e18) * t.priceUsd) FROM trades t
             WHERE t.trader = r.referee COLLATE NOCASE AND t.timestamp >= ? AND t.timestamp <= ?
           ), 0) AS tradeUsd,
           (
             SELECT COUNT(*) FROM tokens k
             WHERE k.deployer = r.referee COLLATE NOCASE AND ${created} >= ? AND ${created} <= ?
           ) AS launches
         FROM referrals r
         WHERE r.created_at <= ?`,
      )
      .all(startsAt, endsAt, startsAt, endsAt, endsAt) as ReferralRaceRow[];
    return rows.map((row) => ({
      ...row,
      tradeUsd: Number(row.tradeUsd),
      launches: Number(row.launches),
    }));
  }
}
