import type { ReferralStorePort } from '../../../core/ports/referral-store.port';
import {
  rankReferralRace,
  raceStatus,
  type RaceConfig,
  type RaceStanding,
} from '../domain/referral-race';

export interface ReferralRaceDeps {
  referrals: Pick<ReferralStorePort, 'getReferralRaceRows'>;
  config: RaceConfig;
  /** Lowercased team wallets that never rank or count as referees. */
  excluded: ReadonlySet<string>;
  now?: () => number;
}

/** The race board: rules, status and every referrer with a valid referral, ranked. */
export interface ReferralRaceBoard extends RaceConfig {
  status: 'upcoming' | 'live' | 'ended';
  totalPrize: number;
  standings: RaceStanding[];
  updatedAt: number;
}

/** The current Referral Race (2026-12-15 to 2027-01-14 ET, 1M GOTON on Arc for the top 10). */
export const DEFAULT_RACE: RaceConfig = {
  startsAt: Date.parse('2026-12-15T00:00:00-05:00'),
  endsAt: Date.parse('2027-01-14T23:59:59.999-05:00'),
  minUsd: 5,
  prizes: [300_000, 200_000, 150_000, 50_000, 50_000, 50_000, 50_000, 50_000, 50_000, 50_000],
  prizeSymbol: 'GOTON (Arc)',
};

/** Reads the race from REFERRAL_RACE_* variables, falling back to DEFAULT_RACE field by field. */
export function raceConfigFromEnv(env: Record<string, string | undefined>): RaceConfig {
  const date = (v: string | undefined, fallback: number) => {
    const t = v ? Date.parse(v) : NaN;
    return Number.isFinite(t) ? t : fallback;
  };
  const prizes = (env.REFERRAL_RACE_PRIZES ?? '')
    .split(',')
    .map((p) => Number(p.trim()))
    .filter((p) => Number.isFinite(p) && p > 0);
  const minUsd = Number(env.REFERRAL_RACE_MIN_USD);
  return {
    startsAt: date(env.REFERRAL_RACE_START, DEFAULT_RACE.startsAt),
    endsAt: date(env.REFERRAL_RACE_END, DEFAULT_RACE.endsAt),
    minUsd:
      Number.isFinite(minUsd) && minUsd >= 0 && env.REFERRAL_RACE_MIN_USD
        ? minUsd
        : DEFAULT_RACE.minUsd,
    prizes: prizes.length ? prizes : DEFAULT_RACE.prizes,
    prizeSymbol: env.REFERRAL_RACE_PRIZE_SYMBOL?.trim() || DEFAULT_RACE.prizeSymbol,
  };
}

export class ReferralRaceService {
  constructor(private readonly deps: ReferralRaceDeps) {}

  async board(): Promise<ReferralRaceBoard> {
    const { referrals, config, excluded } = this.deps;
    const now = this.deps.now?.() ?? Date.now();
    const rows =
      now < config.startsAt
        ? []
        : ((await referrals.getReferralRaceRows?.(config.startsAt, config.endsAt)) ?? []);
    return {
      ...config,
      status: raceStatus(config, now),
      totalPrize: config.prizes.reduce((sum, p) => sum + p, 0),
      standings: rankReferralRace(rows, config, excluded),
      updatedAt: now,
    };
  }
}
