/** First-touch referral attribution: which wallet referred which (off-chain). */
export interface ReferralStorePort {
  /**
   * Attributes `referee` to `referrer`, first-touch: a referee already attributed keeps its first
   * referrer. @returns whether a new attribution was recorded.
   */
  recordReferral?(referee: string, referrer: string, at: number): Promise<boolean>;
  /** The referrer a referee was first attributed to, or null. */
  getReferrerOf?(referee: string): Promise<string | null>;
  /** How many wallets a referrer has referred, and the most recent ones. */
  getReferralStats?(
    referrer: string,
    limit?: number,
  ): Promise<{ count: number; referees: Array<{ referee: string; createdAt: number }> }>;
  /** Every referee of a referrer, with when it was referred (ms). */
  getAllReferees?(referrer: string): Promise<Array<{ referee: string; createdAt: number }>>;
  /** Trades that may earn the referrer a reward (ADR 004), within `windowMs` of each referral. */
  getReferralRewardTrades?(referrer: string, windowMs: number): Promise<ReferralRewardTrade[]>;
  /**
   * Every referral recorded up to `endsAt`, with the USD its referee traded and the tokens it
   * launched between `startsAt` and `endsAt` (ms, inclusive). Feeds the Referral Race.
   */
  /** Every wallet that has referred at least one other. */
  listReferrers?(): Promise<string[]>;
  getReferralRaceRows?(startsAt: number, endsAt: number): Promise<ReferralRaceRow[]>;
}

/** A referral with what its referee did during a race window. */
export interface ReferralRaceRow {
  referrer: string;
  referee: string;
  tradeUsd: number;
  launches: number;
}

/** A trade joined with the referral it may reward and its token's network hints. */
export interface ReferralRewardTrade {
  source: 'trade' | 'launch';
  referee: string;
  referredAt: number;
  tokenAddress: string;
  poolAddress: string;
  trader: string;
  quoteAmount: string;
  tokenAmount: string;
  priceUsd: number;
  timestamp: number;
  curveAddress: string | null;
  pairedToken: string | null;
  tokenPoolAddress: string | null;
  version: string | null;
}
