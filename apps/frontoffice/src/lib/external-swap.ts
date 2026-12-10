import { isDeployed, type NetworkConfig } from '@goton/shared-types';
import { apiFetch } from './api-client';

/**
 * External swap (routed by the Uniswap Trading API through goton's API, which holds the key and
 * checks every transaction). The browser checks again before the wallet signs anything.
 */

export interface ExternalSwapRequestBody {
  chainId: number;
  swapper: `0x${string}`;
  tokenIn: `0x${string}`;
  tokenOut: `0x${string}`;
  amountIn: string;
  slippagePercent: number;
}

export interface ExternalSwapTx {
  to: `0x${string}`;
  data: `0x${string}`;
  value: string;
  gasLimit?: string;
}

export interface PermitData {
  domain: Record<string, unknown>;
  types: Record<string, Array<{ name: string; type: string }>>;
  values: Record<string, unknown>;
}

export interface ExternalSwapQuote {
  routing: string;
  quote: Record<string, unknown>;
  permitData: PermitData | null;
  amountOut: string | null;
}

interface Envelope<T> {
  success: boolean;
  data: T | null;
  error?: { message?: string } | null;
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await apiFetch<Envelope<T>>(path, { method: 'POST', body: JSON.stringify(body) });
  if (!res.success || !res.data) throw new Error(res.error?.message ?? 'Swap request failed');
  return res.data;
}

export async function fetchExternalSwapEnabled(): Promise<boolean> {
  try {
    const res = await apiFetch<Envelope<{ enabled: boolean }>>('/api/swap/status');
    return Boolean(res.success && res.data?.enabled);
  } catch {
    return false;
  }
}

export const requestSwapApproval = (body: ExternalSwapRequestBody) =>
  post<{ approval: ExternalSwapTx | null }>('/api/swap/approval', body);

export const requestSwapQuote = (body: ExternalSwapRequestBody) =>
  post<ExternalSwapQuote>('/api/swap/quote', body);

export const requestSwapBuild = (
  body: ExternalSwapRequestBody & {
    quote: Record<string, unknown>;
    signature?: `0x${string}`;
    permitData?: PermitData;
  },
) => post<{ transaction: ExternalSwapTx }>('/api/swap/build', body);

const same = (a: unknown, b: string) =>
  typeof a === 'string' && a.toLowerCase() === b.toLowerCase();

/** The chain's swap router, or undefined when the chain has no external swap. */
export function swapRouterOf(network: NetworkConfig): `0x${string}` | undefined {
  const router = network.contracts.uniswapTradingRouter;
  return isDeployed(router) && network.externalSwapTokens?.length ? router : undefined;
}

/** Throws unless the transaction goes to the chain's Uniswap router. */
export function assertRouterTx(tx: ExternalSwapTx, network: NetworkConfig): void {
  const router = swapRouterOf(network);
  if (!router || !same(tx.to, router)) {
    throw new Error('Swap blocked: the transaction is not for the Uniswap router');
  }
}

/** Throws unless the approval is for the input token (the API checked its spender is Permit2). */
export function assertApprovalTx(tx: ExternalSwapTx, tokenIn: string): void {
  if (!same(tx.to, tokenIn) || BigInt(tx.value || '0') !== 0n) {
    throw new Error('Swap blocked: unexpected approval transaction');
  }
}

/**
 * Typed data for the wallet from the API's Permit2 data, after checking that it is Permit2 on this
 * chain allowing the chain's Uniswap router to spend the input token.
 */
export function permitTypedData(permit: PermitData, network: NetworkConfig, tokenIn: string) {
  const permit2 = network.contracts.permit2;
  const router = swapRouterOf(network);
  const values = permit.values as { spender?: unknown; details?: { token?: unknown } };
  if (
    !permit2 ||
    !router ||
    !same(permit.domain.verifyingContract, permit2) ||
    Number(permit.domain.chainId) !== network.chainId ||
    !same(values.spender, router) ||
    !same(values.details?.token, tokenIn)
  ) {
    throw new Error('Swap blocked: unexpected Permit2 signature request');
  }
  const types = Object.fromEntries(
    Object.entries(permit.types).filter(([name]) => name !== 'EIP712Domain'),
  );
  // The primary type is the one no other type refers to (PermitSingle for one token).
  const referenced = new Set(Object.values(types).flatMap((fields) => fields.map((f) => f.type)));
  const primaryType = Object.keys(types).find((name) => !referenced.has(name));
  if (!primaryType) throw new Error('Swap blocked: malformed Permit2 data');
  return {
    domain: permit.domain,
    types,
    primaryType,
    message: toTypedValues(types, primaryType, permit.values),
  };
}

/** The API sends uint fields as strings; the wallet library wants bigints. */
function toTypedValues(
  types: Record<string, Array<{ name: string; type: string }>>,
  typeName: string,
  value: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = { ...value };
  for (const field of types[typeName] ?? []) {
    const v = value[field.name];
    if (/^u?int\d*$/.test(field.type) && (typeof v === 'string' || typeof v === 'number')) {
      out[field.name] = BigInt(v);
    } else if (types[field.type] && v && typeof v === 'object') {
      out[field.name] = toTypedValues(types, field.type, v as Record<string, unknown>);
    }
  }
  return out;
}
