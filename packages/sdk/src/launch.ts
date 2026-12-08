import {
  parseEventLogs,
  type Address,
  type Hash,
  type Hex,
  type PublicClient,
  type WalletClient,
} from 'viem';
import { gotonInPoolV4FactoryAbi, launchpadV2FactoryAbi } from './abis.js';
import type { GotonChain } from './chains.js';
import { walletAccount } from './trade.js';

/** Maximum creator buy or sell tax: 10%. */
export const MAX_TAX_BPS = 1_000;

/**
 * How the creator's share of pool fees and taxes is divided, in basis points adding up to 10000.
 * Fixed at launch.
 */
export interface RevenueSplit {
  /** Streamed to token holders pro-rata over 24 hours. */
  holdersBps: number;
  /** TWAP-guarded buyback and burn in the token's own pool. */
  burnBps: number;
  /** Claimable by the creator (or the recipient they redirect to). */
  creatorBps: number;
  /** Sent to the protocol liquidity vault. */
  liquidityBps: number;
}

export interface LaunchParams {
  name: string;
  /** Ticker, 3 to 6 uppercase letters in the app. */
  symbol: string;
  /** Logo URL (https:// or ipfs://). */
  logo: string;
  description?: string;
  twitter?: string;
  telegram?: string;
  website?: string;
  /**
   * The creator's initial buy, in native wei (18 decimals, also on Arc). Required on Arc
   * (at least 4.5 USDC) and Elysium (at least 0.05 HYPE); optional on Robinhood Chain.
   */
  prebuy?: bigint;
  /** Minimum tokens the prebuy must return (slippage floor). Default 0. */
  minTokensOut?: bigint;
  /**
   * Creator buy and sell tax, 0 to 1000 bps (0-10%), fixed forever. Arc and Elysium need at least
   * one of them above 0.
   */
  buyTaxBps?: number;
  sellTaxBps?: number;
  /** Who receives the token tax on Robinhood Chain (defaults to the creator). */
  taxRecipient?: Address;
  /** Defaults to everything to the creator. */
  split?: RevenueSplit;
  /** Lock the prebuy in the chain's vesting vault: nothing before the cliff, linear to the end. */
  vesting?: { cliffSeconds: bigint; durationSeconds: bigint };
}

export interface LaunchResult {
  hash: Hash;
  token: Address;
  /** The bonding curve (Robinhood Chain). */
  curve?: Address;
  /** The Uniswap v4 pool id (Arc and Elysium). */
  poolId?: Hex;
}

const CREATOR_ONLY: RevenueSplit = {
  holdersBps: 0,
  burnBps: 0,
  creatorBps: 10_000,
  liquidityBps: 0,
};

/**
 * Launches a token on a Goton chain and waits for it to be mined. The launch fee and minimum
 * prebuy are read from the factory, so they always match the live contract.
 */
export async function launchToken(
  wallet: WalletClient,
  client: PublicClient,
  chain: GotonChain,
  params: LaunchParams,
): Promise<LaunchResult> {
  const account = walletAccount(wallet, chain);
  const prebuy = params.prebuy ?? 0n;
  const buyTaxBps = params.buyTaxBps ?? 0;
  const sellTaxBps = params.sellTaxBps ?? 0;
  validateLaunch(chain, params, prebuy, buyTaxBps, sellTaxBps);
  const factory = chain.contracts.factory;

  if (chain.model === 'in-pool') {
    const [launchFee, minPrebuy, nativeScale] = await Promise.all([
      client.readContract({
        address: factory,
        abi: gotonInPoolV4FactoryAbi,
        functionName: 'launchFee',
      }),
      client.readContract({
        address: factory,
        abi: gotonInPoolV4FactoryAbi,
        functionName: 'minPrebuy',
      }),
      client.readContract({
        address: factory,
        abi: gotonInPoolV4FactoryAbi,
        functionName: 'nativeScale',
      }),
    ]);
    if (prebuy % nativeScale !== 0n) {
      throw new Error(`${chain.name} prebuys must be a multiple of ${nativeScale} wei`);
    }
    if (prebuy / nativeScale < minPrebuy) {
      throw new Error(
        `${chain.name} launches need a prebuy of at least ${minPrebuy * nativeScale} wei`,
      );
    }
    const split = params.split ?? CREATOR_ONLY;
    const args = [
      {
        name: params.name,
        symbol: params.symbol,
        logo: params.logo,
        description: params.description ?? '',
        twitter: params.twitter ?? '',
        telegram: params.telegram ?? '',
        website: params.website ?? '',
      },
      { buyTaxBps, sellTaxBps, ...split },
      params.minTokensOut ?? 0n,
    ] as const;
    const value = launchFee + prebuy;
    const hash = params.vesting
      ? await wallet.writeContract({
          address: factory,
          abi: gotonInPoolV4FactoryAbi,
          functionName: 'launchTokenWithVesting',
          args: [...args, params.vesting.cliffSeconds, params.vesting.durationSeconds],
          value,
          account,
          chain: wallet.chain,
        })
      : await wallet.writeContract({
          address: factory,
          abi: gotonInPoolV4FactoryAbi,
          functionName: 'launchToken',
          args,
          value,
          account,
          chain: wallet.chain,
        });
    const receipt = await client.waitForTransactionReceipt({ hash });
    if (receipt.status !== 'success') throw new Error(`Launch transaction reverted: ${hash}`);
    const [event] = parseEventLogs({
      abi: gotonInPoolV4FactoryAbi,
      logs: receipt.logs,
      eventName: 'TokenLaunchedV4',
    });
    if (!event) throw new Error(`No TokenLaunchedV4 event in ${hash}`);
    return { hash, token: event.args.token, poolId: event.args.poolId };
  }

  const launchFee = await client.readContract({
    address: factory,
    abi: launchpadV2FactoryAbi,
    functionName: 'launchFee',
  });
  const args = [
    params.name,
    params.symbol,
    params.logo,
    params.description ?? '',
    params.twitter ?? '',
    params.telegram ?? '',
    params.website ?? '',
    params.minTokensOut ?? 0n,
    { buyTaxBps, sellTaxBps, taxRecipient: params.taxRecipient ?? account.address },
    // All zero keeps the factory's default split (everything to the creator).
    params.split ?? { holdersBps: 0, burnBps: 0, creatorBps: 0, liquidityBps: 0 },
  ] as const;
  const value = launchFee + prebuy;
  const hash = params.vesting
    ? await wallet.writeContract({
        address: factory,
        abi: launchpadV2FactoryAbi,
        functionName: 'launchTokenV2WithVesting',
        args: [...args, params.vesting.cliffSeconds, params.vesting.durationSeconds],
        value,
        account,
        chain: wallet.chain,
      })
    : await wallet.writeContract({
        address: factory,
        abi: launchpadV2FactoryAbi,
        functionName: 'launchTokenV2WithConfig',
        args,
        value,
        account,
        chain: wallet.chain,
      });
  const receipt = await client.waitForTransactionReceipt({ hash });
  if (receipt.status !== 'success') throw new Error(`Launch transaction reverted: ${hash}`);
  const [event] = parseEventLogs({
    abi: launchpadV2FactoryAbi,
    logs: receipt.logs,
    eventName: 'TokenLaunchedV2',
  });
  if (!event) throw new Error(`No TokenLaunchedV2 event in ${hash}`);
  return { hash, token: event.args.token, curve: event.args.curve };
}

/** Rejects a launch the factory would revert, before anything is signed. */
export function validateLaunch(
  chain: GotonChain,
  params: LaunchParams,
  prebuy: bigint,
  buyTaxBps: number,
  sellTaxBps: number,
): void {
  if (!params.name.trim() || !params.symbol.trim()) throw new Error('name and symbol are required');
  for (const [label, bps] of [
    ['buyTaxBps', buyTaxBps],
    ['sellTaxBps', sellTaxBps],
  ] as const) {
    if (!Number.isInteger(bps) || bps < 0 || bps > MAX_TAX_BPS) {
      throw new Error(`${label} must be an integer from 0 to ${MAX_TAX_BPS}`);
    }
  }
  if (chain.model === 'in-pool' && buyTaxBps === 0 && sellTaxBps === 0) {
    throw new Error(`${chain.name} launches need a buy or sell tax above 0`);
  }
  if (prebuy < 0n) throw new Error('prebuy cannot be negative');
  if (params.vesting && prebuy === 0n) {
    throw new Error('Vesting locks the prebuy, so it needs a prebuy above 0');
  }
  if (params.split) {
    const parts = Object.values(params.split);
    if (parts.some((p) => !Number.isInteger(p) || p < 0)) {
      throw new Error('split values must be non-negative integers');
    }
    const total = parts.reduce((sum, p) => sum + p, 0);
    if (total !== 10_000) throw new Error(`split must add up to 10000 bps, got ${total}`);
  }
}
