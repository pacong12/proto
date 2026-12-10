import {
  NATIVE_CURRENCY,
  SUPPORTED_CHAINS,
  isAddress,
  isDeployed,
  type NetworkConfig,
} from '@goton/shared-types';

/**
 * External swap: a swap routed by the Uniswap Trading API and executed through the chain's
 * Uniswap Universal Router. These rules are pure: what a request must hold, and what the
 * transactions the API returns must look like before the user is asked to sign them.
 */

/** A rule broken by a request or by a transaction the Trading API returned. */
export class ExternalSwapError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ExternalSwapError';
  }
}

export interface ExternalSwapRequest {
  network: NetworkConfig;
  router: `0x${string}`;
  swapper: `0x${string}`;
  tokenIn: `0x${string}`;
  tokenOut: `0x${string}`;
  /** Exact input in tokenIn base units, as a decimal string. */
  amountIn: string;
  slippagePercent: number;
}

/** A transaction as the Trading API returns it. */
export interface TradingApiTransaction {
  to?: string;
  from?: string;
  data?: string;
  value?: string;
  chainId?: number;
  gasLimit?: string;
}

/** The fields of a transaction the wallet is asked to send. */
export interface SwapTransaction {
  to: `0x${string}`;
  data: `0x${string}`;
  value: string;
  gasLimit?: string;
}

export const MIN_SLIPPAGE_PERCENT = 0.05;
export const MAX_SLIPPAGE_PERCENT = 50;
const MAX_AMOUNT = 10n ** 40n;
/** ERC-20 approve(address,uint256). */
const APPROVE_SELECTOR = '0x095ea7b3';

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export function isNativeToken(address: string): boolean {
  return same(address, NATIVE_CURRENCY);
}

/**
 * Native value the router may take for `amountIn` of `token`: the amount itself for the gas
 * token, the amount scaled to native decimals for the gas token's ERC-20 face (USDC on Arc), else
 * zero.
 */
export function nativeValueFor(network: NetworkConfig, token: string, amountIn: string): bigint {
  if (isNativeToken(token)) return BigInt(amountIn);
  const listed = network.externalSwapTokens?.find((t) => same(t.address, token));
  if (!listed?.paidAsNative) return 0n;
  const shift = network.nativeCurrency.decimals - listed.decimals;
  return shift >= 0 ? BigInt(amountIn) * 10n ** BigInt(shift) : 0n;
}

/** Whether the input needs no ERC-20 approval: the gas token or its ERC-20 face. */
export function needsNoApproval(network: NetworkConfig, token: string): boolean {
  return nativeValueFor(network, token, '1') > 0n;
}

/** The chain's swap router, or undefined when the chain has no external swap. */
export function externalSwapRouter(network: NetworkConfig): `0x${string}` | undefined {
  const router = network.contracts.uniswapTradingRouter;
  return isDeployed(router) && network.externalSwapTokens?.length ? router : undefined;
}

function parseAmount(raw: unknown): string {
  const text = typeof raw === 'string' ? raw.trim() : '';
  if (!/^\d{1,41}$/.test(text)) {
    throw new ExternalSwapError('INVALID_AMOUNT', 'amountIn must be an integer in base units');
  }
  const amount = BigInt(text);
  if (amount <= 0n || amount > MAX_AMOUNT) {
    throw new ExternalSwapError('INVALID_AMOUNT', 'amountIn must be greater than zero');
  }
  return amount.toString();
}

/** Validates a swap request body. Throws ExternalSwapError on the first broken rule. */
export function parseExternalSwapRequest(body: unknown): ExternalSwapRequest {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const network = SUPPORTED_CHAINS[Number(b.chainId)];
  if (!network) throw new ExternalSwapError('INVALID_CHAIN', 'Unsupported chainId');
  const router = externalSwapRouter(network);
  if (!router) {
    throw new ExternalSwapError('SWAP_UNAVAILABLE', `Swaps are not available on ${network.name}`);
  }
  const { swapper, tokenIn, tokenOut } = b;
  if (!isAddress(swapper) || isNativeToken(swapper)) {
    throw new ExternalSwapError('INVALID_ADDRESS', 'swapper must be a wallet address');
  }
  if (!isAddress(tokenIn) || !isAddress(tokenOut)) {
    throw new ExternalSwapError('INVALID_ADDRESS', 'tokenIn and tokenOut must be addresses');
  }
  if (same(tokenIn, tokenOut)) {
    throw new ExternalSwapError('SAME_TOKEN', 'tokenIn and tokenOut must differ');
  }
  const nativeListed = network.externalSwapTokens!.some((t) => isNativeToken(t.address));
  if (!nativeListed && (isNativeToken(tokenIn) || isNativeToken(tokenOut))) {
    throw new ExternalSwapError(
      'NATIVE_UNSUPPORTED',
      `Swap the ERC-20 form of ${network.nativeCurrency.symbol} on ${network.name}`,
    );
  }
  const slippagePercent = Number(b.slippagePercent);
  if (
    !Number.isFinite(slippagePercent) ||
    slippagePercent < MIN_SLIPPAGE_PERCENT ||
    slippagePercent > MAX_SLIPPAGE_PERCENT
  ) {
    throw new ExternalSwapError(
      'INVALID_SLIPPAGE',
      `slippagePercent must be between ${MIN_SLIPPAGE_PERCENT} and ${MAX_SLIPPAGE_PERCENT}`,
    );
  }
  return {
    network,
    router,
    swapper,
    tokenIn,
    tokenOut,
    amountIn: parseAmount(b.amountIn),
    slippagePercent,
  };
}

function hexOrDecimal(value: string | undefined): bigint {
  if (value === undefined || value === '') return 0n;
  if (!/^(0x[0-9a-fA-F]+|\d+)$/.test(value)) {
    throw new ExternalSwapError('BAD_TRANSACTION', 'Swap transaction value is malformed');
  }
  return BigInt(value);
}

function requireData(data: string | undefined): `0x${string}` {
  if (typeof data !== 'string' || !/^0x[0-9a-fA-F]{8,}$/.test(data)) {
    throw new ExternalSwapError('BAD_TRANSACTION', 'Swap transaction has no calldata');
  }
  return data as `0x${string}`;
}

/**
 * Checks the swap transaction the Trading API built: it must go to the chain's Universal Router,
 * from the swapper, on the request's chain, with calldata, and send native value only for a
 * native input, never more than the input amount.
 */
export function verifySwapTransaction(
  tx: TradingApiTransaction | undefined,
  req: ExternalSwapRequest,
): SwapTransaction {
  if (!tx || typeof tx !== 'object') {
    throw new ExternalSwapError('BAD_TRANSACTION', 'No swap transaction returned');
  }
  if (typeof tx.to !== 'string' || !same(tx.to, req.router)) {
    throw new ExternalSwapError(
      'UNTRUSTED_ROUTER',
      'Swap transaction is not for the Uniswap router',
    );
  }
  if (tx.from !== undefined && !same(String(tx.from), req.swapper)) {
    throw new ExternalSwapError('BAD_TRANSACTION', 'Swap transaction is for another wallet');
  }
  if (tx.chainId !== undefined && Number(tx.chainId) !== req.network.chainId) {
    throw new ExternalSwapError('BAD_TRANSACTION', 'Swap transaction is for another chain');
  }
  const data = requireData(tx.data);
  const value = hexOrDecimal(tx.value);
  const maxValue = nativeValueFor(req.network, req.tokenIn, req.amountIn);
  if (value > maxValue) {
    throw new ExternalSwapError('BAD_TRANSACTION', 'Swap transaction sends more than the input');
  }
  return {
    to: req.router,
    data,
    value: value.toString(),
    ...(tx.gasLimit && /^\d+$/.test(String(tx.gasLimit)) ? { gasLimit: String(tx.gasLimit) } : {}),
  };
}

/**
 * Checks an approval transaction the Trading API returned: an ERC-20 approve on tokenIn, sent by
 * the swapper, whose spender is Permit2 (the Universal Router pulls tokens through Permit2).
 */
export function verifyApprovalTransaction(
  tx: TradingApiTransaction | null | undefined,
  req: ExternalSwapRequest,
): SwapTransaction | null {
  if (!tx) return null;
  const permit2 = req.network.contracts.permit2;
  if (!isDeployed(permit2)) {
    throw new ExternalSwapError('SWAP_UNAVAILABLE', 'Permit2 is not configured on this chain');
  }
  if (typeof tx.to !== 'string' || !same(tx.to, req.tokenIn)) {
    throw new ExternalSwapError('BAD_TRANSACTION', 'Approval is not for the input token');
  }
  if (tx.from !== undefined && !same(String(tx.from), req.swapper)) {
    throw new ExternalSwapError('BAD_TRANSACTION', 'Approval is for another wallet');
  }
  const data = requireData(tx.data);
  const spender = `0x${data.slice(34, 74)}`;
  if (!data.toLowerCase().startsWith(APPROVE_SELECTOR) || !same(spender, permit2)) {
    throw new ExternalSwapError('BAD_TRANSACTION', 'Approval must be to Permit2');
  }
  if (hexOrDecimal(tx.value) !== 0n) {
    throw new ExternalSwapError('BAD_TRANSACTION', 'Approval must not send value');
  }
  return { to: req.tokenIn, data, value: '0' };
}

/** The quote fields the build step checks against the request. */
export interface TradingApiQuote {
  chainId?: number;
  swapper?: string;
  input?: { token?: string; amount?: string };
  output?: { token?: string; amount?: string; recipient?: string };
}

/** A quote returned to the browser must be the one asked for, before /swap turns it into calldata. */
export function verifyQuoteMatchesRequest(quote: unknown, req: ExternalSwapRequest): void {
  const q = (quote && typeof quote === 'object' ? quote : {}) as TradingApiQuote;
  const ok =
    Number(q.chainId) === req.network.chainId &&
    typeof q.swapper === 'string' &&
    same(q.swapper, req.swapper) &&
    typeof q.input?.token === 'string' &&
    same(q.input.token, req.tokenIn) &&
    String(q.input?.amount) === req.amountIn &&
    typeof q.output?.token === 'string' &&
    same(q.output.token, req.tokenOut) &&
    (q.output.recipient === undefined || same(String(q.output.recipient), req.swapper));
  if (!ok) throw new ExternalSwapError('QUOTE_MISMATCH', 'Quote does not match the swap request');
}

/** Highest integrator fee goton charges on an external swap: 1% (Uniswap allows up to 5%). */
export const MAX_INTEGRATOR_FEE_BIPS = 100;

/**
 * goton's fee on external swaps from the environment: null (no fee) unless both a positive
 * whole number of bips, at most MAX_INTEGRATOR_FEE_BIPS, and a recipient address are set.
 */
export function parseIntegratorFee(
  bipsRaw: string | undefined,
  recipient: string | undefined,
): { recipient: `0x${string}`; bips: number } | null {
  const bips = Number(bipsRaw);
  if (!Number.isInteger(bips) || bips <= 0 || bips > MAX_INTEGRATOR_FEE_BIPS) return null;
  if (!isAddress(recipient) || isNativeToken(recipient)) return null;
  return { recipient, bips };
}
