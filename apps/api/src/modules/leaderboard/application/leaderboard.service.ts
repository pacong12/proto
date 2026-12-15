/** One ranked wallet. `value` is USD volume for traders and creators, a count for referrers. */
export interface LeaderboardEntry {
  wallet: string;
  value: number;
  /** Trades (traders), tokens launched (creators) or qualifying referrals (referrers). */
  count: number;
}

export interface Leaderboard {
  period: '7d' | '30d';
  since: number;
  traders: LeaderboardEntry[];
  creators: LeaderboardEntry[];
  referrers: LeaderboardEntry[];
}

export interface LeaderboardStorePort {
  topTraders(sinceMs: number, limit: number): Promise<LeaderboardEntry[]>;
  topCreators(sinceMs: number, limit: number): Promise<LeaderboardEntry[]>;
  /** Referrers by referrals made since `sinceMs` whose referee traded `minUsd`+ or launched. */
  topReferrers(sinceMs: number, minUsd: number, limit: number): Promise<LeaderboardEntry[]>;
}

export const LEADERBOARD_SIZE = 10;
/** A referral counts once the friend traded at least this much (USD) or launched a token. */
export const REFERRAL_MIN_USD = 5;
const DAY = 24 * 60 * 60 * 1000;

/** Weekly and monthly leaders on goton, without team wallets. */
export class LeaderboardService {
  constructor(
    private readonly store: LeaderboardStorePort,
    private readonly excluded: ReadonlySet<string>,
    private readonly now: () => number = Date.now,
  ) {}

  async get(period: '7d' | '30d'): Promise<Leaderboard> {
    const since = this.now() - (period === '30d' ? 30 : 7) * DAY;
    // Read extra rows so excluded wallets never shorten the list.
    const extra = LEADERBOARD_SIZE + this.excluded.size;
    const keep = (rows: LeaderboardEntry[]) =>
      rows.filter((r) => !this.excluded.has(r.wallet.toLowerCase())).slice(0, LEADERBOARD_SIZE);
    const [traders, creators, referrers] = await Promise.all([
      this.store.topTraders(since, extra),
      this.store.topCreators(since, extra),
      this.store.topReferrers(since, REFERRAL_MIN_USD, extra),
    ]);
    return {
      period,
      since,
      traders: keep(traders),
      creators: keep(creators),
      referrers: keep(referrers),
    };
  }
}
