import { formatEther, parseEventLogs, type PublicClient, type WalletClient } from 'viem';
import {
  gotonInPoolV4FactoryAbi,
  nativeWeiPerQuoteUnit,
  poolQuoteOf,
  type NetworkConfig,
} from '@goton/shared-types';
import { revenueSplitToBps, taxPercentToBps } from '@goton/math-sdk';
import type { ChainLaunchParams, ChainLaunchResult } from '../types';
import { LaunchpadChainAdapter } from '../shared/base.adapter';
import type { V4QuoteConfig } from '../shared/v4-swap';
import { parseInitialBuyWei } from '../shared/utils';

/**
 * In-pool v4 chains (Arc, Elysium): tokens launch straight into a Uniswap v4 pool quoted in the
 * chain's pool quote currency (Arc USDC, native HYPE). Taxes and the revenue split are fixed at
 * launch by the chain's GotonInPoolV4Factory; trading goes through GotonV4Router. Tokens from a
 * legacy bonding-curve factory still trade on their curve.
 */
export class InPoolV4ChainAdapter extends LaunchpadChainAdapter {
  /** Native wei per quote unit (10^12 for Arc's 6-decimal USDC, 1 for a native quote). */
  private readonly quoteUnit: bigint;
  protected readonly poolQuote: V4QuoteConfig;

  constructor(network: NetworkConfig) {
    super(network);
    this.quoteUnit = nativeWeiPerQuoteUnit(network);
    this.poolQuote = { quote: poolQuoteOf(network), nativeScale: this.quoteUnit };
  }

  async launchToken(
    params: ChainLaunchParams,
    walletClient: WalletClient,
    publicClient: PublicClient,
    account: `0x${string}`,
    onHashEmitted?: (hash: `0x${string}`) => void,
  ): Promise<ChainLaunchResult | null> {
    const factory = this.requireFactory();
    const prebuyWei = parseInitialBuyWei(params.initialBuyAmountEth);
    const minPrebuyWei = this.network.launchConfigV2?.minPrebuyWei ?? 0n;
    if (prebuyWei < minPrebuyWei) {
      throw new Error(
        `${this.network.name} launches require a prebuy of at least ${formatEther(minPrebuyWei)} ${this.network.nativeCurrency.symbol}.`,
      );
    }
    // Vesting locks the prebuy's tokens: with no prebuy the vault refuses the schedule on-chain.
    if (params.vesting && prebuyWei === 0n) {
      throw new Error('Vesting needs a prebuy: enter an initial buy or turn vesting off.');
    }
    const buyTaxBps = taxPercentToBps(params.buyTaxPercent ?? 0);
    const sellTaxBps = taxPercentToBps(params.sellTaxPercent ?? 0);
    if (buyTaxBps === 0 && sellTaxBps === 0) {
      throw new Error(
        `${this.network.name} tokens need a buy or sell tax above 0% (it is fixed forever).`,
      );
    }
    const split = revenueSplitToBps(params.revenueSplit);

    const launchArgs = [
      {
        name: params.name,
        symbol: params.symbol,
        logo: params.logo,
        description: params.description,
        twitter: params.socials.twitter ?? '',
        telegram: params.socials.telegram ?? '',
        website: params.socials.website ?? '',
      },
      { buyTaxBps, sellTaxBps, ...split },
      params.minInitialTokensOut ?? 0n,
    ] as const;
    const value =
      this.network.launchConfig.launchFeeWei + (prebuyWei / this.quoteUnit) * this.quoteUnit;
    const hash = params.vesting
      ? await walletClient.writeContract({
          address: factory,
          abi: gotonInPoolV4FactoryAbi,
          functionName: 'launchTokenWithVesting',
          args: [...launchArgs, params.vesting.cliffSeconds, params.vesting.durationSeconds],
          value,
          account,
          chain: walletClient.chain,
        })
      : await walletClient.writeContract({
          address: factory,
          abi: gotonInPoolV4FactoryAbi,
          functionName: 'launchToken',
          args: launchArgs,
          value,
          account,
          chain: walletClient.chain,
        });

    const receipt = await this.confirmLaunch(hash, walletClient, publicClient, onHashEmitted);
    if (!receipt) return null;

    const [launch] = parseEventLogs({
      abi: gotonInPoolV4FactoryAbi,
      logs: receipt.logs,
      eventName: 'TokenLaunchedV4',
    });
    if (!launch) return null;
    return {
      tokenAddress: launch.args.token,
      poolAddress: launch.args.poolId,
      // Taxes and split are applied atomically by the launch transaction.
      taxApplied: true,
      splitApplied: true,
    };
  }
}
