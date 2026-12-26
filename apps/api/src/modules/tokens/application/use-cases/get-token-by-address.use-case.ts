import {
  LaunchedTokenEntity,
  TokenMarketData,
  CHAINS,
  resolveTokenNetwork,
} from '@goton/shared-types';
import { getChainMathConfig } from '@goton/math-sdk';
import { TokenRepositoryPort } from '../../../../core/ports/token.repository.port';
import { isHiddenToken } from '../../../../core/hidden-tokens';
import { ChainIndexerPort } from '../../domain/ports/chain.indexer.port';
import { PriceFeedPort } from '../../../../core/ports/price-feed.port';
import { CalculatePricingUseCase } from './calculate-pricing.use-case';

export interface TokenDetailResult {
  token: LaunchedTokenEntity;
  marketData: TokenMarketData;
}

/** How long an address that no chain knows is remembered as unknown. */
export const UNKNOWN_TOKEN_TTL_MS = 60_000;

export class GetTokenByAddressUseCase {
  /**
   * Addresses that no chain recognised, until when. Without this every request for an unknown
   * address cost up to four RPC calls, which made the endpoint slow (p99 ~1.8s under load) and let
   * anyone amplify random-address requests into RPC traffic.
   */
  private readonly unknownUntil = new Map<string, number>();
  /** Lookups in progress, so concurrent requests for one address share a single RPC round. */
  private readonly inflight = new Map<string, Promise<LaunchedTokenEntity | null>>();

  constructor(
    private readonly tokenRepository: TokenRepositoryPort,
    private readonly chainIndexer: ChainIndexerPort,
    private readonly calculatePricing: CalculatePricingUseCase,
    private readonly priceFeed: PriceFeedPort,
    private readonly now: () => number = Date.now,
    /** Called when a token is found on chain but was not in the database yet. */
    private readonly onDiscovered?: (token: LaunchedTokenEntity) => void,
  ) {}

  /** Looks the address up on every chain at once; earlier entries win, as in the sequential order. */
  private async hydrateFromChain(address: `0x${string}`): Promise<LaunchedTokenEntity | null> {
    const key = address.toLowerCase();
    const until = this.unknownUntil.get(key);
    if (until !== undefined) {
      if (until > this.now()) return null;
      this.unknownUntil.delete(key);
    }
    const pending = this.inflight.get(key);
    if (pending) return pending;

    const idx = this.chainIndexer;
    const attempts: Array<Promise<LaunchedTokenEntity | null>> = [];
    // V2 factories first, then V1, each over every chain.
    if (typeof idx.fetchV2LaunchedTokenFromFactory === 'function') {
      attempts.push(...CHAINS.map((net) => idx.fetchV2LaunchedTokenFromFactory!(address, net)));
    }
    if (typeof idx.fetchLaunchedTokenFromChain === 'function') {
      attempts.push(...CHAINS.map((net) => idx.fetchLaunchedTokenFromChain!(address, net)));
    }
    const lookup = Promise.all(attempts.map((a) => a.catch(() => null)))
      .then(async (results) => {
        const token = results.find((t): t is LaunchedTokenEntity => Boolean(t)) ?? null;
        if (token) {
          await this.tokenRepository.save(token);
          this.onDiscovered?.(token);
        } else this.unknownUntil.set(key, this.now() + UNKNOWN_TOKEN_TTL_MS);
        return token;
      })
      .finally(() => this.inflight.delete(key));
    this.inflight.set(key, lookup);
    return lookup;
  }

  /**
   * Derive 24h price change percentage from trade history.
   * Finds the first trade that occurred >= 24h ago and computes
   * (currentPriceUsd - price24hAgo) / price24hAgo * 100.
   * Returns 0 when there is insufficient history.
   */
  private async computePriceChange24h(
    address: `0x${string}`,
    currentPriceUsd: number,
  ): Promise<number> {
    if (currentPriceUsd <= 0) return 0;
    // Trade timestamps are in milliseconds (the previous seconds cutoff never matched, so the
    // change was always 0).
    const cutoff = this.now() - 86_400_000;
    // Queried directly where the repository can: the newest 500 trades of an active token do not
    // reach 24h back, which compared the price against a trade only hours old.
    const repo = this.tokenRepository;
    if (repo.getPriceAnchor && repo.getTradeFlow) {
      const flow = await repo.getTradeFlow(address, cutoff + 1);
      if (flow.buys + flow.sells === 0) return 0;
      const anchor = await repo.getPriceAnchor(address, cutoff);
      if (!anchor || anchor.priceUsd <= 0) return 0;
      return ((currentPriceUsd - anchor.priceUsd) / anchor.priceUsd) * 100;
    }
    const trades = await this.tokenRepository.getTrades(address, 500, 0);
    // The newest trade at or before the cutoff or, for a token younger than 24h, its first trade
    // (change since launch). Order-independent: repositories differ in sort order.
    const byTime = [...trades].sort((a, b) => a.timestamp - b.timestamp);
    // No trade in the window: the price in the quote asset has not moved. Comparing against an
    // older trade would report the quote's USD drift since then (e.g. -9.85% after 16 quiet days).
    if (!byTime.some((t) => t.timestamp > cutoff)) return 0;
    const anchor = byTime.filter((t) => t.timestamp <= cutoff).pop() ?? byTime[0];
    if (!anchor || anchor.priceUsd <= 0) return 0;
    return ((currentPriceUsd - anchor.priceUsd) / anchor.priceUsd) * 100;
  }

  /**
   * Compute total trading volume in USD for the last 24 hours.
   * Sums wethAmount (native quote) for all trades in the 24h window and multiplies
   * by quoteAssetPriceUsd (1.0 for Arc/USDC, live ETH price for Robinhood).
   * Summed in the repository where it can; the newest 500 trades undercount an active token.
   */
  private async computeVolume24h(
    address: `0x${string}`,
    quoteAssetPriceUsd: number,
  ): Promise<number> {
    const cutoff = this.now() - 86_400_000; // ms
    if (this.tokenRepository.getTradeFlow) {
      const flow = await this.tokenRepository.getTradeFlow(address, cutoff);
      return (flow.buyQuote + flow.sellQuote) * quoteAssetPriceUsd;
    }
    const trades = await this.tokenRepository.getTrades(address, 500, 0);
    return trades
      .filter((t) => (t.timestamp ?? 0) >= cutoff)
      .reduce((sum, t) => sum + parseFloat(t.wethAmount || '0') * quoteAssetPriceUsd, 0);
  }

  async execute(address: `0x${string}`): Promise<TokenDetailResult | null> {
    // A hidden token reads as unknown, and is never hydrated from the chain again.
    if (isHiddenToken(address)) return null;
    // The database is checked first, so a token indexed after a negative lookup shows up at once.
    const token =
      (await this.tokenRepository.findByAddress(address)) ?? (await this.hydrateFromChain(address));

    if (!token) return null;

    // ------------------------------------------------------------------
    // Clean Architecture: Resolve network and quote asset price per chain
    // ------------------------------------------------------------------
    const network = resolveTokenNetwork(token);
    const quoteAssetPriceUsd = await this.priceFeed.getQuoteAssetPriceUsd(network.chainId);

    // ------------------------------------------------------------------
    // V2 Bonding Curve pricing path
    // ------------------------------------------------------------------
    if (token.version === 'v2' && token.curveAddress) {
      // Live on-chain curve state, never the stored snapshot: its virtualEthReserve already
      // includes all net ETH raised on the curve.
      const curveState = await this.chainIndexer.fetchV2CurveState(token.curveAddress, network);
      // After graduation the pool's price: the newest trade's spot price. The pool opens at the
      // curve's last price and only swaps move it, so this is it as of the last indexed block.
      // Newest by block time, not bounded by this server's clock: a block stamped ahead of it
      // would otherwise leave the price on an older trade.
      const newest = curveState.graduated
        ? await this.tokenRepository.getPriceAnchor?.(token.address, Number.MAX_SAFE_INTEGER)
        : null;
      const marketData = this.calculatePricing.fromCurve(
        token,
        curveState,
        quoteAssetPriceUsd,
        newest?.priceQuote,
      );

      const priceChange24h = await this.computePriceChange24h(token.address, marketData.priceUsd);
      // Recompute volume24hUsd from trades — calculatePricing does not have access to trades,
      // so it always emits 0. We compute it here and include it in the saved market data.
      const volume24hUsd = await this.computeVolume24h(token.address, quoteAssetPriceUsd);
      const marketDataWithChange = { ...marketData, priceChange24h, volume24hUsd };

      await this.tokenRepository.saveMarketData(marketDataWithChange);

      // Refresh stored V2 curve params. initialBuyAmount stays the creator's launch buy (from
      // TokenLaunched): it was overwritten with everything the curve had raised on every view.
      await this.tokenRepository.save({
        ...token,
        isGraduated: curveState.graduated,
        virtualEthReserve: curveState.virtualEthReserve.toString(),
        virtualTokenReserve: curveState.virtualTokenReserve.toString(),
        graduationTarget: curveState.graduationTarget.toString(),
      });

      return {
        token: { ...token, isGraduated: curveState.graduated },
        marketData: marketDataWithChange,
      };
    }

    // ------------------------------------------------------------------
    // In-pool v4 launches (Arc, Elysium, Ink): no V3 pool to read, so the newest trade's spot
    // price, or the opening price before the first trade
    // ------------------------------------------------------------------
    if (token.version === 'v4') {
      const newest = await this.tokenRepository.getPriceAnchor?.(
        token.address,
        Number.MAX_SAFE_INTEGER,
      );
      const totalSupply = BigInt(token.totalSupply || '1000000000000000000000000000');
      const marketData = this.calculatePricing.execute({
        address: token.address,
        spotPriceNative:
          newest?.priceQuote && newest.priceQuote > 0
            ? newest.priceQuote
            : openingSpotPrice(network.chainId, totalSupply),
        pairedPrincipalWei: 0n,
        ethPriceUsd: quoteAssetPriceUsd,
        thresholdWei: network.launchConfig.graduationThresholdWei,
        totalSupply,
      });
      const priceChange24h = await this.computePriceChange24h(token.address, marketData.priceUsd);
      const volume24hUsd = await this.computeVolume24h(token.address, quoteAssetPriceUsd);
      const marketDataWithChange = { ...marketData, priceChange24h, volume24hUsd };
      void this.tokenRepository.saveMarketData(marketDataWithChange);
      return { token, marketData: marketDataWithChange };
    }

    // ------------------------------------------------------------------
    // V1 Uniswap V3 pricing path
    // ------------------------------------------------------------------
    const [slot0, graduation] = await Promise.all([
      this.chainIndexer.fetchPoolSlot0(token.poolAddress as `0x${string}`),
      this.chainIndexer.fetchGraduationStatus(token.address, network),
    ]);

    const marketData = this.calculatePricing.execute({
      address: token.address,
      sqrtPriceX96: slot0.sqrtPriceX96,
      isToken0: token.isToken0,
      pairedPrincipalWei: graduation.pairedPrincipal,
      ethPriceUsd: quoteAssetPriceUsd,
      thresholdWei: graduation.threshold,
      totalSupply: BigInt(token.totalSupply || '1000000000000000000000000000'),
    });

    const priceChange24h = await this.computePriceChange24h(token.address, marketData.priceUsd);
    const volume24hUsd = await this.computeVolume24h(token.address, quoteAssetPriceUsd);
    const marketDataWithChange = { ...marketData, priceChange24h, volume24hUsd };

    // Fire-and-forget: market data write must not block the GET response path.
    void this.tokenRepository.saveMarketData(marketDataWithChange);

    return { token, marketData: marketDataWithChange };
  }
}

/**
 * The opening spot price of an in-pool v4 launch, in the quote asset: the pool opens at a market
 * cap equal to the chain's virtual quote reserve. A token launched without a prebuy (Ink) has no
 * trade yet, and pricing it from no price at all fell back to a placeholder.
 */
function openingSpotPrice(chainId: number, totalSupply: bigint): number {
  const math = getChainMathConfig(chainId);
  if (!math || math.model !== 'v4-in-pool' || totalSupply === 0n) return 0;
  return Number(math.virtualQuoteReserve) / Number(totalSupply);
}
