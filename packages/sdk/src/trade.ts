import {
  erc20Abi,
  type Account,
  type Address,
  type Hash,
  type PublicClient,
  type WalletClient,
} from 'viem';
import {
  bondingCurveAbi,
  gotonInPoolV4FactoryAbi,
  gotonV4RouterAbi,
  launchpadV2FactoryAbi,
} from './abis.js';
import type { GotonChain } from './chains.js';

const ZERO: Address = '0x0000000000000000000000000000000000000000';
const BPS = 10_000n;
/** Router deadline: 20 minutes from now. */
const DEADLINE_SECONDS = 1_200;

/** A Uniswap v4 PoolKey. */
export interface PoolKey {
  currency0: Address;
  currency1: Address;
  fee: number;
  tickSpacing: number;
  hooks: Address;
}

/**
 * Where a token trades right now:
 * - `curve`: on its bonding curve (Robinhood Chain, before graduation);
 * - `graduating`: the curve is full but its liquidity has not moved to the pool yet. `buy` and
 *   `sell` graduate it first (permissionless), or call `graduate`;
 * - `pool`: in its locked Uniswap v4 pool.
 */
export type TokenPhase = 'curve' | 'graduating' | 'pool';

export interface TokenState {
  token: Address;
  phase: TokenPhase;
  /** The bonding curve (Robinhood Chain tokens only). */
  curve?: Address;
  creator: Address;
  poolKey: PoolKey;
}

/** The PoolKey of a Goton token's v4 pool (currencies sorted by address). */
export function poolKeyOf(chain: GotonChain, token: Address): PoolKey {
  const quote = chain.poolQuote;
  const tokenFirst = BigInt(token) < BigInt(quote);
  return {
    currency0: tokenFirst ? token : quote,
    currency1: tokenFirst ? quote : token,
    fee: chain.poolFee,
    tickSpacing: chain.tickSpacing,
    hooks: chain.contracts.hook,
  };
}

/** `amount` less `slippageBps` (100 = 1%). Never 0, which would drop the protection. */
export function applySlippage(amount: bigint, slippageBps: number): bigint {
  if (!Number.isInteger(slippageBps) || slippageBps < 0 || slippageBps >= 10_000) {
    throw new Error('slippageBps must be an integer from 0 to 9999');
  }
  const min = (amount * (BPS - BigInt(slippageBps))) / BPS;
  if (min <= 0n) throw new Error('This trade is too small to protect with a minimum output.');
  return min;
}

/** Reads a Goton token's launch record and current phase. Throws for a non-Goton token. */
export async function getTokenState(
  client: PublicClient,
  chain: GotonChain,
  token: Address,
): Promise<TokenState> {
  const poolKey = poolKeyOf(chain, token);
  if (chain.model === 'in-pool') {
    const [creator, splitter] = await client.readContract({
      address: chain.contracts.factory,
      abi: gotonInPoolV4FactoryAbi,
      functionName: 'launches',
      args: [token],
    });
    if (splitter === ZERO) throw unknownToken(chain, token);
    return { token, phase: 'pool', creator, poolKey };
  }

  const [, curve, creator, , graduated] = await client.readContract({
    address: chain.contracts.factory,
    abi: launchpadV2FactoryAbi,
    functionName: 'launches',
    args: [token],
  });
  if (curve === ZERO) throw unknownToken(chain, token);
  if (graduated) return { token, phase: 'pool', curve, creator, poolKey };
  const curveDone = await client.readContract({
    address: curve,
    abi: bondingCurveAbi,
    functionName: 'graduated',
  });
  return { token, phase: curveDone ? 'graduating' : 'curve', curve, creator, poolKey };
}

export interface QuoteOptions {
  /**
   * The account a pool quote is simulated from. Pool quotes run the router's swap, so the account
   * must hold the input (and, for a sell, have approved the router). Not needed on the curve.
   */
  account?: Address;
  /** A state read earlier with getTokenState, to skip reading it again. */
  state?: TokenState;
}

/**
 * Tokens (raw, 18 decimals) that `amountIn` of the native token buys right now, after the curve
 * fee or the pool's LP fee and tax.
 */
export async function quoteBuy(
  client: PublicClient,
  chain: GotonChain,
  token: Address,
  amountIn: bigint,
  options: QuoteOptions = {},
): Promise<bigint> {
  const state = options.state ?? (await getTokenState(client, chain, token));
  if (state.phase === 'curve') {
    const [tokensOut] = await client.readContract({
      address: state.curve!,
      abi: bondingCurveAbi,
      functionName: 'getAmountOutBuy',
      args: [amountIn],
    });
    return tokensOut;
  }
  assertTradable(state);
  return simulatePoolSwap(client, chain, state, true, amountIn, requireAccount(options.account));
}

/**
 * Native token (wei, 18 decimals, also on Arc) that selling `tokenAmount` pays right now, after
 * fees and tax.
 */
export async function quoteSell(
  client: PublicClient,
  chain: GotonChain,
  token: Address,
  tokenAmount: bigint,
  options: QuoteOptions = {},
): Promise<bigint> {
  const state = options.state ?? (await getTokenState(client, chain, token));
  if (state.phase === 'curve') {
    const [quoteOut] = await client.readContract({
      address: state.curve!,
      abi: bondingCurveAbi,
      functionName: 'getAmountOutSell',
      args: [tokenAmount],
    });
    return quoteOut;
  }
  assertTradable(state);
  const out = await simulatePoolSwap(
    client,
    chain,
    state,
    false,
    tokenAmount,
    requireAccount(options.account),
  );
  return out * chain.nativeScale;
}

export interface TradeParams {
  token: Address;
  /** Buy: native wei to spend (18 decimals, also on Arc). Sell: raw tokens to sell. */
  amountIn: bigint;
  /** Allowed slippage from the live quote, in basis points (default 100 = 1%). */
  slippageBps?: number;
  /**
   * An explicit floor instead of `slippageBps`: tokens for a buy, native wei for a sell. Must be
   * above 0.
   */
  minAmountOut?: bigint;
  /** Called with each transaction hash as it is sent (approval, graduation, trade). */
  onTransaction?: (hash: Hash, kind: 'approve' | 'graduate' | 'trade') => void;
}

/** Buys a Goton token with the chain's native token. Returns the trade's transaction hash. */
export function buy(
  wallet: WalletClient,
  client: PublicClient,
  chain: GotonChain,
  params: TradeParams,
): Promise<Hash> {
  return trade(wallet, client, chain, params, true);
}

/**
 * Sells a Goton token for the chain's native token. Approves exactly `amountIn` first when the
 * allowance is short (no unlimited approvals). Returns the trade's transaction hash.
 */
export function sell(
  wallet: WalletClient,
  client: PublicClient,
  chain: GotonChain,
  params: TradeParams,
): Promise<Hash> {
  return trade(wallet, client, chain, params, false);
}

/**
 * Moves a finished bonding curve into its locked v4 pool. Permissionless; `buy` and `sell` do it
 * themselves when needed. Returns the transaction hash once mined.
 */
export async function graduate(
  wallet: WalletClient,
  client: PublicClient,
  chain: GotonChain,
  token: Address,
): Promise<Hash> {
  if (chain.model !== 'bonding-curve') {
    throw new Error(`${chain.name} tokens launch in their pool; there is nothing to graduate`);
  }
  const account = walletAccount(wallet, chain);
  const hash = await wallet.writeContract({
    address: chain.contracts.factory,
    abi: launchpadV2FactoryAbi,
    functionName: 'graduate',
    args: [token],
    account,
    chain: wallet.chain,
  });
  await waitForSuccess(client, hash, 'Graduation');
  return hash;
}

async function trade(
  wallet: WalletClient,
  client: PublicClient,
  chain: GotonChain,
  params: TradeParams,
  isBuy: boolean,
): Promise<Hash> {
  const account = walletAccount(wallet, chain);
  const owner = account.address;
  if (params.amountIn <= 0n) throw new Error('amountIn must be above 0');
  if (params.minAmountOut !== undefined && params.minAmountOut <= 0n) {
    throw new Error('minAmountOut must be above 0');
  }
  const slippageBps = params.slippageBps ?? 100;
  let state = await getTokenState(client, chain, params.token);

  if (state.phase === 'graduating') {
    const hash = await wallet.writeContract({
      address: chain.contracts.factory,
      abi: launchpadV2FactoryAbi,
      functionName: 'graduate',
      args: [params.token],
      account,
      chain: wallet.chain,
    });
    params.onTransaction?.(hash, 'graduate');
    await waitForSuccess(client, hash, 'Graduation');
    state = { ...state, phase: 'pool' };
  }

  const spender = state.phase === 'curve' ? state.curve! : chain.contracts.router;
  if (!isBuy) {
    await approveExact(wallet, client, account, params.token, spender, params.amountIn, (h) =>
      params.onTransaction?.(h, 'approve'),
    );
  }

  let hash: Hash;
  if (state.phase === 'curve') {
    const quoted = isBuy
      ? await quoteBuy(client, chain, params.token, params.amountIn, { state })
      : await quoteSell(client, chain, params.token, params.amountIn, { state });
    const minOut = params.minAmountOut ?? applySlippage(quoted, slippageBps);
    hash = isBuy
      ? await wallet.writeContract({
          address: state.curve!,
          abi: bondingCurveAbi,
          functionName: 'buy',
          args: [minOut],
          value: params.amountIn,
          account,
          chain: wallet.chain,
        })
      : await wallet.writeContract({
          address: state.curve!,
          abi: bondingCurveAbi,
          functionName: 'sell',
          args: [params.amountIn, minOut],
          account,
          chain: wallet.chain,
        });
  } else {
    // Pool amounts on the quote side are in the quote's own units (6 decimals for Arc USDC).
    const amountIn = isBuy ? toQuoteUnits(chain, params.amountIn) : params.amountIn;
    let minOut: bigint;
    if (params.minAmountOut !== undefined) {
      minOut = isBuy ? params.minAmountOut : params.minAmountOut / chain.nativeScale;
      if (minOut <= 0n) throw new Error('minAmountOut is below one quote unit');
    } else {
      const quoted = await simulatePoolSwap(client, chain, state, isBuy, params.amountIn, owner);
      minOut = applySlippage(quoted, slippageBps);
    }
    hash = await wallet.writeContract({
      ...routerCall(chain, state, isBuy, amountIn, minOut, owner),
      account,
      chain: wallet.chain,
    });
  }
  params.onTransaction?.(hash, 'trade');
  return hash;
}

function routerCall(
  chain: GotonChain,
  state: TokenState,
  isBuy: boolean,
  amountIn: bigint,
  minOut: bigint,
  recipient: Address,
) {
  const quoteIsCurrency0 = state.poolKey.currency0.toLowerCase() === chain.poolQuote.toLowerCase();
  return {
    address: chain.contracts.router,
    abi: gotonV4RouterAbi,
    functionName: 'swapExactIn',
    args: [
      state.poolKey,
      isBuy === quoteIsCurrency0,
      amountIn,
      minOut,
      recipient,
      BigInt(Math.floor(Date.now() / 1000) + DEADLINE_SECONDS),
    ],
    // Buys pay the quote as native value (Arc: quote units scaled back to 18-decimal wei).
    value: isBuy ? amountIn * chain.nativeScale : 0n,
  } as const;
}

/** The router's own simulation, without a floor: output in the output's raw units. */
async function simulatePoolSwap(
  client: PublicClient,
  chain: GotonChain,
  state: TokenState,
  isBuy: boolean,
  amountIn: bigint,
  account: Address,
): Promise<bigint> {
  const raw = isBuy ? toQuoteUnits(chain, amountIn) : amountIn;
  const { result } = await client.simulateContract({
    ...routerCall(chain, state, isBuy, raw, 0n, account),
    account,
  });
  return result;
}

/** Native wei to pool quote units; throws when the amount is not a whole quote unit. */
function toQuoteUnits(chain: GotonChain, nativeWei: bigint): bigint {
  if (nativeWei % chain.nativeScale !== 0n) {
    throw new Error(
      `${chain.name} amounts must be whole ${chain.nativeCurrency.symbol} base units (multiples of ${chain.nativeScale} wei)`,
    );
  }
  return nativeWei / chain.nativeScale;
}

async function approveExact(
  wallet: WalletClient,
  client: PublicClient,
  account: Account,
  token: Address,
  spender: Address,
  amount: bigint,
  onSent: (hash: Hash) => void,
): Promise<void> {
  const allowance = await client.readContract({
    address: token,
    abi: erc20Abi,
    functionName: 'allowance',
    args: [account.address, spender],
  });
  if (allowance >= amount) return;
  const hash = await wallet.writeContract({
    address: token,
    abi: erc20Abi,
    functionName: 'approve',
    args: [spender, amount],
    account,
    chain: wallet.chain,
  });
  onSent(hash);
  await waitForSuccess(client, hash, 'Approval');
}

export async function waitForSuccess(
  client: PublicClient,
  hash: Hash,
  what: string,
): Promise<void> {
  const receipt = await client.waitForTransactionReceipt({ hash });
  if (receipt.status !== 'success') throw new Error(`${what} transaction reverted: ${hash}`);
}

/** The wallet's account, after checking the wallet is on `chain`. */
export function walletAccount(wallet: WalletClient, chain: GotonChain): Account {
  if (!wallet.account) throw new Error('The wallet client needs an account');
  if (wallet.chain && wallet.chain.id !== chain.chainId) {
    throw new Error(
      `The wallet is on chain ${wallet.chain.id}, but this call is for ${chain.name} (${chain.chainId})`,
    );
  }
  return wallet.account;
}

function requireAccount(account: Address | undefined): Address {
  if (!account) {
    throw new Error('Pool quotes simulate the swap, so they need options.account');
  }
  return account;
}

function assertTradable(state: TokenState): void {
  if (state.phase === 'graduating') {
    throw new Error(
      'The curve is full and its liquidity has not moved to the pool yet; graduate it first',
    );
  }
}

function unknownToken(chain: GotonChain, token: Address): Error {
  return new Error(`${token} was not launched by the Goton factory on ${chain.name}`);
}
