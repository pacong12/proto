/**
 * Referral Race: a time-boxed campaign that ranks referrers by valid referrals. Pure functions,
 * no I/O. A referral is valid when the referee was referred before the race ended and, during
 * the race, traded at least `minUsd` on goton or launched a token. Team wallets never rank or
 * count as referees. Prizes are paid by hand after the team reviews the top entries for shared
 * funding sources and wash trades, so the standings are provisional.
 */

/** One recorded referral with what its referee did during the race. */
export interface RaceReferralRow {
  referrer: string;
  referee: string;
  /** USD value the referee traded on goton during the race. */
  tradeUsd: number;
  /** Tokens the referee launched during the race. */
  launches: number;
}

export interface RaceConfig {
  /** Start and end of the race (ms, inclusive). */
  startsAt: number;
  endsAt: number;
  /** Minimum traded USD for a referral to count. */
  minUsd: number;
  /** Prize per rank, first place first, in `prizeSymbol` units. */
  prizes: number[];
  prizeSymbol: string;
}

export interface RaceStanding {
  rank: number;
  referrer: string;
  /** Referrals that meet the race rules. */
  valid: number;
  /** Referrals recorded before the race ended, valid or not. */
  total: number;
  /** Provisional prize for this rank, 0 outside the prize places. */
  prize: number;
}

export function isValidRaceReferral(row: RaceReferralRow, minUsd: number): boolean {
  return row.tradeUsd >= minUsd || row.launches > 0;
}

/**
 * Ranks referrers by valid referrals, then by total referrals, then by address so the order is
 * stable. Referrers without a valid referral are left out.
 */
export function rankReferralRace(
  rows: readonly RaceReferralRow[],
  config: Pick<RaceConfig, 'minUsd' | 'prizes'>,
  excluded: ReadonlySet<string>,
): RaceStanding[] {
  const board = new Map<string, { valid: number; total: number; referees: Set<string> }>();
  for (const row of rows) {
    const referrer = row.referrer.toLowerCase();
    const referee = row.referee.toLowerCase();
    if (referrer === referee || excluded.has(referrer) || excluded.has(referee)) continue;
    const entry = board.get(referrer) ?? { valid: 0, total: 0, referees: new Set<string>() };
    // First-touch attribution makes a referee unique already; guard against duplicate rows.
    if (entry.referees.has(referee)) continue;
    entry.referees.add(referee);
    entry.total++;
    if (isValidRaceReferral(row, config.minUsd)) entry.valid++;
    board.set(referrer, entry);
  }
  return [...board.entries()]
    .filter(([, e]) => e.valid > 0)
    .sort(([a, x], [b, y]) => y.valid - x.valid || y.total - x.total || a.localeCompare(b))
    .map(([referrer, e], i) => ({
      rank: i + 1,
      referrer,
      valid: e.valid,
      total: e.total,
      prize: config.prizes[i] ?? 0,
    }));
}

/** Where the race stands at `now`. */
export function raceStatus(config: Pick<RaceConfig, 'startsAt' | 'endsAt'>, now: number) {
  if (now < config.startsAt) return 'upcoming' as const;
  if (now > config.endsAt) return 'ended' as const;
  return 'live' as const;
}
