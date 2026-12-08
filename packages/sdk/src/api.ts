import type { Address, Hex } from 'viem';
import type { GotonChain } from './chains.js';

/** A token as the API returns it. Large integers arrive as decimal strings. */
export interface ApiToken {
  address: Address;
  name: string;
  symbol: string;
  decimals: number;
  totalSupply: string;
  logo: string;
  description: string;
  socials: {
    twitter?: string;
    telegram?: string;
    discord?: string;
    website?: string;
    farcaster?: string;
  };
  taxConfig?: {
    buyTaxBps?: number;
    sellTaxBps?: number;
    taxRecipient?: Address;
  };
  deployer: Address;
  /** Bonding curve address before graduation, or the v4 pool id (bytes32) once in a pool. */
  poolAddress: Address | Hex;
  curveAddress?: Address;
  isGraduated?: boolean;
  chainId?: number;
  /** `v2` bonding curve, `v4` in-pool launch. */
  version?: 'v1' | 'v2' | 'v4';
  createdAt: number;
  initialBuyAmount?: string;
  [extra: string]: unknown;
}

export interface ApiMarketData {
  address: Address;
  /** Price in the chain's quote currency (ETH, USDC or HYPE). */
  priceInWeth: number;
  priceUsd: number;
  marketCapUsd: number;
  fdvUsd: number;
  /** Quote raised so far, and the amount that graduates the token (decimal strings). */
  pairedPrincipalWeth: string;
  graduationThresholdWeth: string;
  /** 0 to 1. */
  graduationProgress: number;
  isGraduated: boolean;
  volume24hUsd: number;
  priceChange24h?: number;
}

export interface ApiTokenWithMarket {
  token: ApiToken;
  marketData: ApiMarketData | null;
}

export interface ApiTrade {
  id: string;
  tokenAddress: Address;
  poolAddress: Address | Hex;
  trader: Address;
  isBuy: boolean;
  /** Raw token units. */
  tokenAmount: string;
  /** Raw quote units. */
  wethAmount: string;
  priceUsd: number;
  priceQuote?: number;
  blockNumber: string;
  transactionHash: Hex;
  timestamp: number;
}

export interface ApiCandle {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface ApiHolder {
  address: Address;
  /** Raw token units. */
  balance: string;
  percent: number;
}

/** Candle sizes the API serves, in seconds. */
export type CandleResolution = 1 | 60 | 300 | 900 | 3600 | 14400 | 86400;

/** A failed request: the API's error code and message, with the HTTP status. */
export class GotonApiError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'GotonApiError';
  }
}

export interface GotonApiOptions {
  /** API origin. Defaults to https://api.goton.cloud. */
  baseUrl?: string;
  /** A fetch implementation (defaults to the global one). */
  fetch?: typeof fetch;
  /** Extra headers for every request. */
  headers?: Record<string, string>;
}

interface Envelope<T> {
  success: boolean;
  data: T;
  error?: { code?: string; message?: string } | null;
}

export const DEFAULT_API_URL = 'https://api.goton.cloud';

/**
 * Read-only client for the public Goton API (tokens, market data, trades, candles, holders and
 * the DEX Screener adapter). Every method returns the envelope's `data` or throws GotonApiError.
 */
export class GotonApi {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly headers: Record<string, string>;

  constructor(options: GotonApiOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_API_URL).replace(/\/+$/, '');
    const f = options.fetch ?? globalThis.fetch;
    if (!f) throw new Error('No fetch implementation available; pass options.fetch');
    this.fetchImpl = f.bind(globalThis);
    this.headers = { accept: 'application/json', ...options.headers };
  }

  /** Tokens on every chain, newest first, with market data (at most 100 per page). */
  listTokens(
    params: { limit?: number; offset?: number; deployer?: Address } = {},
  ): Promise<ApiTokenWithMarket[]> {
    return this.get('/api/tokens', params);
  }

  /** One token and its market data. */
  getToken(address: Address): Promise<{ token: ApiToken; marketData: ApiMarketData }> {
    return this.get(`/api/tokens/${address}`);
  }

  /** Recent trades of a token, newest first. */
  getTrades(address: Address, params: { limit?: number } = {}): Promise<ApiTrade[]> {
    return this.get(`/api/tokens/${address}/trades`, params);
  }

  /** Price candles of a token. */
  getCandles(
    address: Address,
    params: { resolution?: CandleResolution; fillGaps?: boolean } = {},
  ): Promise<ApiCandle[]> {
    return this.get(`/api/tokens/${address}/ohlcv`, params);
  }

  /** Largest holders of a token. */
  getHolders(address: Address): Promise<ApiHolder[]> {
    return this.get(`/api/tokens/${address}/holders`);
  }

  /** Limit, take-profit and stop-loss orders; `owner` or `token` is required. */
  getOrders(params: {
    owner?: Address;
    token?: Address;
    status?: 'open' | 'filled' | 'cancelled';
  }): Promise<Record<string, unknown>[]> {
    if (!params.owner && !params.token) {
      throw new Error('getOrders needs an owner or a token');
    }
    return this.get('/api/orders', params);
  }

  /** Protocol totals for one chain. */
  getAnalytics(
    chain: GotonChain | number,
    params: { range?: '24h' | '30d' | '12m' } = {},
  ): Promise<Record<string, unknown>> {
    const chainId = typeof chain === 'number' ? chain : chain.chainId;
    return this.get('/api/analytics', { chainId, ...params });
  }

  /** DEX Screener adapter: the latest block the indexer has stored for a chain. */
  getLatestBlock(
    chain: GotonChain | string,
  ): Promise<{ block: { blockNumber: number; blockTimestamp: number } }> {
    return this.getRaw(`/dex/latest-block`, { chain: slugOf(chain) });
  }

  /** DEX Screener adapter: swap, join and exit events in an inclusive block range. */
  getEvents(
    chain: GotonChain | string,
    fromBlock: number | bigint,
    toBlock: number | bigint,
  ): Promise<{ events: Record<string, unknown>[] }> {
    return this.getRaw(`/dex/events`, {
      chain: slugOf(chain),
      fromBlock: String(fromBlock),
      toBlock: String(toBlock),
    });
  }

  private url(path: string, params?: object): string {
    const url = new URL(`${this.baseUrl}${path}`);
    for (const [key, value] of Object.entries(params ?? {})) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
    return url.toString();
  }

  private async request(path: string, params?: object): Promise<{ res: Response; body: unknown }> {
    const res = await this.fetchImpl(this.url(path, params), { headers: this.headers });
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      throw new GotonApiError(`Non-JSON response from ${path}`, 'BAD_RESPONSE', res.status);
    }
    return { res, body };
  }

  /** An enveloped endpoint (`{ success, data, error }`). */
  private async get<T>(path: string, params?: object): Promise<T> {
    const { res, body } = await this.request(path, params);
    const envelope = body as Envelope<T>;
    if (!res.ok || !envelope || envelope.success === false) {
      throw new GotonApiError(
        envelope?.error?.message ?? `Request to ${path} failed`,
        envelope?.error?.code ?? 'HTTP_ERROR',
        res.status,
      );
    }
    return envelope.data;
  }

  /** A DEX Screener adapter endpoint (plain JSON on success, an envelope on error). */
  private async getRaw<T>(path: string, params?: object): Promise<T> {
    const { res, body } = await this.request(path, params);
    if (!res.ok) {
      const error = (body as Envelope<unknown>)?.error;
      throw new GotonApiError(
        error?.message ?? `Request to ${path} failed`,
        error?.code ?? 'HTTP_ERROR',
        res.status,
      );
    }
    return body as T;
  }
}

function slugOf(chain: GotonChain | string): string {
  return typeof chain === 'string' ? chain : chain.slug;
}
