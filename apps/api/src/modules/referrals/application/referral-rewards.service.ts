import { resolveTokenNetwork } from '@goton/shared-types';
import type { ReferralStorePort } from '../../../core/ports/referral-store.port';
import {
  computeReferralRewards,
  REWARD_WINDOW_MS,
  type ReferralRewards,
  type RewardTradeRow,
} from '../domain/referral-rewards';

export interface ReferralRewardsDeps {
  referrals: Pick<ReferralStorePort, 'getAllReferees' | 'getReferralRewardTrades'>;
  /** Lowercased team wallets that never earn or count. */
  excluded: ReadonlySet<string>;
  /** Lowercased referrers paid at the partner rate. */
  partners: ReadonlySet<string>;
  now?: () => number;
}

/** A referrer's accrued referral rewards (ADR 004), estimated from indexed trades. */
export class ReferralRewardsService {
  constructor(private readonly deps: ReferralRewardsDeps) {}

  async forReferrer(referrer: string): Promise<ReferralRewards> {
    const { referrals, excluded, partners } = this.deps;
    const now = this.deps.now?.() ?? Date.now();
    const [referees, trades] = await Promise.all([
      referrals.getAllReferees?.(referrer) ?? [],
      referrals.getReferralRewardTrades?.(referrer, REWARD_WINDOW_MS) ?? [],
    ]);
    const rows: RewardTradeRow[] = trades.map((t) => {
      const network = resolveTokenNetwork({
        pairedToken: t.pairedToken ?? undefined,
        poolAddress: t.tokenPoolAddress ?? undefined,
        curveAddress: t.curveAddress ?? undefined,
        version: t.version ?? undefined,
      });
      return {
        source: t.source,
        referee: t.referee,
        referredAt: t.referredAt,
        tokenAddress: t.tokenAddress,
        poolAddress: t.poolAddress,
        curveAddress: t.curveAddress,
        trader: t.trader,
        quoteAmount: t.quoteAmount,
        tokenAmount: t.tokenAmount,
        priceUsd: t.priceUsd,
        timestamp: t.timestamp,
        chainId: network.chainId,
        quoteSymbol: network.nativeCurrency.symbol,
      };
    });
    return computeReferralRewards(referrer, rows, referees, { excluded, partners }, now);
  }
}
