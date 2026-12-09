import {
  ALL_CHAINS,
  getNetworkConfig,
  stableQuoteUsd,
  type NetworkConfig,
} from '@goton/shared-types';
import { PriceFeedPort } from '../../../../core/ports/price-feed.port';
import { logger, errorContext } from '../../../../core/logging/structured-logger';

export interface CoinGeckoConfig {
  apiKey?: string;
  cacheTtlMs?: number;
  /** Seeds every currency's cache (tests), so no request is made until it expires. */
  initialPrice?: number;
}

type PriceSource = NonNullable<NetworkConfig['quotePriceFeed']>;

const ETH_SOURCE: PriceSource = { coingeckoId: 'ethereum', coinbasePair: 'ETH-USD' };

export class CoinGeckoPriceFeedAdapter implements PriceFeedPort {
  private readonly apiKey?: string;
  private readonly cacheTtlMs: number;
  private readonly initialPrice?: number;
  private readonly startedAt = Date.now();

  /** Last live price per CoinGecko id. */
  private readonly cache = new Map<string, { price: number; at: number }>();

  constructor(config?: Partial<CoinGeckoConfig>) {
    this.apiKey = config?.apiKey ?? process.env.COINGECKO_API_KEY;
    this.cacheTtlMs = config?.cacheTtlMs ?? 60_000; // 60s cache TTL to respect rate limits
    this.initialPrice = config?.initialPrice;
  }

  async getEthPriceUsd(): Promise<number> {
    return this.getPriceUsd(ETH_SOURCE);
  }

  /** $1 for a stablecoin quote, else the network's quote price feed (ETH when it declares none). */
  async getQuoteAssetPriceUsd(chainId: number): Promise<number> {
    const network = ALL_CHAINS.find((n) => n.chainId === chainId) ?? getNetworkConfig(chainId);
    return stableQuoteUsd(network) ?? this.getPriceUsd(network.quotePriceFeed ?? ETH_SOURCE);
  }

  private async getPriceUsd(source: PriceSource): Promise<number> {
    const now = Date.now();
    const cached = this.cache.get(source.coingeckoId) ?? this.seed();
    if (cached && now - cached.at < this.cacheTtlMs) return cached.price;

    try {
      const price = await this.fetchCoinGecko(source.coingeckoId);
      this.cache.set(source.coingeckoId, { price, at: now });
      return price;
    } catch (err) {
      // If we already have a live price cached from a previous successful fetch, reuse it
      if (cached) {
        logger.warn(
          '[CoinGeckoPriceFeed] Primary fetch failed, using cached live price',
          errorContext(err),
        );
        return cached.price;
      }

      // Secondary live public ticker attempt (Coinbase spot)
      try {
        const price = await this.fetchCoinbase(source.coinbasePair);
        this.cache.set(source.coingeckoId, { price, at: now });
        return price;
      } catch (cbErr) {
        logger.warn('[CoinGeckoPriceFeed] Secondary feed failed', errorContext(cbErr));
      }

      const symbol = source.coinbasePair.split('-')[0];
      throw new Error(
        `Failed to retrieve live ${symbol} price from live feeds: ${(err as Error).message}`,
        { cause: err },
      );
    }
  }

  private seed(): { price: number; at: number } | undefined {
    return this.initialPrice ? { price: this.initialPrice, at: this.startedAt } : undefined;
  }

  private async fetchCoinGecko(id: string): Promise<number> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };

    if (this.apiKey) {
      if (this.apiKey.startsWith('CG-')) {
        headers['x-cg-demo-api-key'] = this.apiKey;
      } else {
        headers['x-cg-pro-api-key'] = this.apiKey;
      }
    }

    const res = await fetch(
      `https://api.coingecko.com/api/v3/simple/price?ids=${id}&vs_currencies=usd`,
      { headers, signal: AbortSignal.timeout(3000) },
    );

    if (!res.ok) {
      throw new Error(`CoinGecko HTTP error: ${res.status} ${res.statusText}`);
    }

    const data = (await res.json()) as Record<string, { usd?: number } | undefined>;
    const price = data[id]?.usd;
    if (typeof price === 'number' && price > 0) return price;
    throw new Error('CoinGecko returned invalid price data');
  }

  private async fetchCoinbase(pair: string): Promise<number> {
    const res = await fetch(`https://api.coinbase.com/v2/prices/${pair}/spot`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) throw new Error(`Coinbase HTTP error: ${res.status} ${res.statusText}`);
    const data = (await res.json()) as { data?: { amount?: string } };
    const price = parseFloat(data?.data?.amount || '');
    if (!isNaN(price) && price > 0) return price;
    throw new Error('Coinbase returned invalid price data');
  }
}
