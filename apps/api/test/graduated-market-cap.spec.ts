import { describe, expect, it } from 'vitest';
import { INK_NETWORK, ROBINHOOD_CHAIN, type LaunchedTokenEntity } from '@goton/shared-types';
import { InMemoryTokenRepository } from '../src/app/storage/in-memory-token.repository';
import { CalculatePricingUseCase } from '../src/modules/tokens/application/use-cases/calculate-pricing.use-case';
import { GetTokenByAddressUseCase } from '../src/modules/tokens/application/use-cases/get-token-by-address.use-case';

const NOW = 1_800_000_000_000;
const TOKEN = '0x00000000000000000000000000000000000000aa' as const;
const graduatedCurve = {
  fetchV2CurveState: async () => ({
    totalEthRaised: 42n * 10n ** 17n,
    virtualEthReserve: 3n * 10n ** 18n,
    virtualTokenReserve: 10n ** 27n,
    graduationTarget: 42n * 10n ** 17n,
    graduated: true,
  }),
};

describe('graduated token market data', () => {
  it('uses the newest trade even when its block is stamped ahead of the server clock', async () => {
    const repo = new InMemoryTokenRepository();
    await repo.save({
      address: TOKEN,
      name: 'T',
      symbol: 'T',
      decimals: 18,
      totalSupply: '1000000000000000000000000000',
      logo: '',
      description: '',
      socials: {},
      deployer: TOKEN,
      pairedToken: ROBINHOOD_CHAIN.contracts.weth,
      poolAddress: TOKEN,
      curveAddress: TOKEN,
      isToken0: false,
      poolFee: 10000,
      positionId: 0n,
      restrictionsEndBlock: 0n,
      launchBlock: 0n,
      createdAt: 0,
      initialBuyAmount: '0',
      version: 'v2',
      isGraduated: true,
    } as unknown as LaunchedTokenEntity);
    // The first curve trade, then pool trades whose blocks are ahead of this server's clock.
    const trades = [
      { priceQuote: 2e-9, at: NOW - 3_600_000 },
      { priceQuote: 3e-7, at: NOW + 5_000 },
      { priceQuote: 4e-7, at: NOW + 9_000 },
    ];
    for (const [i, t] of trades.entries()) {
      await repo.saveTrade({
        id: `t${i}`,
        tokenAddress: TOKEN,
        poolAddress: TOKEN,
        trader: TOKEN,
        isBuy: true,
        tokenAmount: '1',
        wethAmount: '0.1',
        priceUsd: t.priceQuote * 2000,
        priceQuote: t.priceQuote,
        blockNumber: BigInt(i + 1),
        transactionHash: '0x0',
        timestamp: t.at,
      } as never);
    }
    const useCase = new GetTokenByAddressUseCase(
      repo,
      graduatedCurve as never,
      new CalculatePricingUseCase(),
      { getQuoteAssetPriceUsd: async () => 2000 } as never,
      () => NOW,
    );
    const { marketData } = (await useCase.execute(TOKEN))!;
    expect(marketData.priceInWeth).toBeCloseTo(4e-7, 15);
    expect(marketData.marketCapUsd).toBeCloseTo(4e-7 * 2000 * 1e9, 3); // Viewing the token keeps the creator's launch buy, not the 4.2 ETH the curve raised.
    expect((await repo.findByAddress(TOKEN))?.initialBuyAmount).toBe('0');
  });

  it('prices an in-pool (v4) launch from its newest trade, not a V3 pool it does not have', async () => {
    const repo = new InMemoryTokenRepository();
    await repo.save({
      address: TOKEN,
      name: 'T',
      symbol: 'T',
      decimals: 18,
      totalSupply: '1000000000000000000000000000',
      logo: '',
      description: '',
      socials: {},
      deployer: TOKEN,
      pairedToken: ROBINHOOD_CHAIN.contracts.weth,
      poolAddress: `0x${'1'.repeat(64)}`,
      isToken0: false,
      poolFee: 10000,
      positionId: 0n,
      restrictionsEndBlock: 0n,
      launchBlock: 0n,
      createdAt: 0,
      initialBuyAmount: '0',
      version: 'v4',
    } as unknown as LaunchedTokenEntity);
    await repo.saveTrade({
      id: 't0',
      tokenAddress: TOKEN,
      poolAddress: TOKEN,
      trader: TOKEN,
      isBuy: true,
      tokenAmount: '1',
      wethAmount: '1',
      priceUsd: 2.68e-6,
      priceQuote: 2.68e-6,
      blockNumber: 1n,
      transactionHash: '0x0',
      timestamp: NOW - 1000,
    } as never);
    const indexer = {
      // A V3 slot0 read of a pool id fails; the adapter then falls back to a default price.
      fetchPoolSlot0: async () => ({ sqrtPriceX96: 2505414483750479299401734n, tick: 0 }),
      fetchGraduationStatus: async () => ({
        pairedPrincipal: 0n,
        threshold: 1n,
        graduated: false,
        progress: 0,
      }),
    };
    const useCase = new GetTokenByAddressUseCase(
      repo,
      indexer as never,
      new CalculatePricingUseCase(),
      { getQuoteAssetPriceUsd: async () => 1 } as never,
      () => NOW,
    );
    const { marketData } = (await useCase.execute(TOKEN))!;
    expect(marketData.priceUsd).toBeCloseTo(2.68e-6, 12);
    expect(marketData.marketCapUsd).toBeCloseTo(2680, 3);
  });

  it('prices an in-pool (v4) launch with no trade yet at its opening price', async () => {
    // Ink launches need no prebuy, so a new token can have no trade at all.
    const repo = new InMemoryTokenRepository();
    await repo.save({
      address: TOKEN,
      name: 'T',
      symbol: 'T',
      decimals: 18,
      totalSupply: '1000000000000000000000000000',
      logo: '',
      description: '',
      socials: {},
      deployer: TOKEN,
      pairedToken: INK_NETWORK.contracts.weth,
      poolAddress: `0x${'2'.repeat(64)}`,
      isToken0: false,
      poolFee: 10000,
      positionId: 0n,
      restrictionsEndBlock: 0n,
      launchBlock: 0n,
      createdAt: 0,
      initialBuyAmount: '0',
      version: 'v4',
    } as unknown as LaunchedTokenEntity);
    const useCase = new GetTokenByAddressUseCase(
      repo,
      {} as never,
      new CalculatePricingUseCase(),
      { getQuoteAssetPriceUsd: async () => 2000 } as never,
      () => NOW,
    );
    const { marketData } = (await useCase.execute(TOKEN))!;
    // Ink opens at a market cap of about 1.689 ETH, not the 1 ETH placeholder.
    expect(marketData.priceInWeth).toBeCloseTo(1.689235e-9, 14);
    expect(marketData.marketCapUsd).toBeCloseTo(3378.47, 1);
  });
});
