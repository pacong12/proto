import { afterEach, describe, expect, it } from 'vitest';
import { ROBINHOOD_CHAIN, type LaunchedTokenEntity } from '@goton/shared-types';
import { hiddenTokens, isHiddenToken } from '../src/core/hidden-tokens';
import { InMemoryTokenRepository } from '../src/app/storage/in-memory-token.repository';
import { SqliteTokenRepository } from '../src/app/storage/sqlite-token.repository';
import { CalculatePricingUseCase } from '../src/modules/tokens/application/use-cases/calculate-pricing.use-case';
import { findAllTokens } from '../src/modules/tokens/application/all-tokens';
import { GetTokenByAddressUseCase } from '../src/modules/tokens/application/use-cases/get-token-by-address.use-case';

const SHOWN = '0x00000000000000000000000000000000000000aa' as const;
const HIDDEN = '0x00000000000000000000000000000000000000Bb' as const;

function token(address: `0x${string}`): LaunchedTokenEntity {
  return {
    address,
    name: 'T',
    symbol: 'T',
    decimals: 18,
    totalSupply: '1000000000000000000000000000',
    logo: '',
    description: '',
    socials: {},
    deployer: address,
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
  } as unknown as LaunchedTokenEntity;
}

describe('HIDDEN_TOKENS', () => {
  afterEach(() => {
    delete process.env.HIDDEN_TOKENS;
  });

  it('parses addresses case-insensitively and ignores anything else', () => {
    const set = hiddenTokens(` ${HIDDEN}, not-an-address,,0x12 `);
    expect([...set]).toEqual([HIDDEN.toLowerCase()]);
    expect(isHiddenToken(HIDDEN.toUpperCase().replace('0X', '0x'), set)).toBe(true);
    expect(isHiddenToken(SHOWN, set)).toBe(false);
  });

  it('leaves hidden tokens out of listings and their detail', async () => {
    process.env.HIDDEN_TOKENS = HIDDEN;
    const repo = new InMemoryTokenRepository();
    await repo.save(token(SHOWN));
    await repo.save(token(HIDDEN));

    expect((await repo.findAll()).map((t) => t.address)).toEqual([SHOWN]);
    // Still stored, so indexing, fees and referral rewards are unaffected.
    expect(await repo.findByAddress(HIDDEN)).not.toBeNull();

    const useCase = new GetTokenByAddressUseCase(
      repo,
      {} as never,
      new CalculatePricingUseCase(),
      { getQuoteAssetPriceUsd: async () => 2000 } as never,
      () => 0,
    );
    expect(await useCase.execute(HIDDEN)).toBeNull();
    expect(await useCase.execute(SHOWN)).not.toBeNull();
  });

  it('leaves hidden tokens out of SQLite listings', async () => {
    process.env.HIDDEN_TOKENS = HIDDEN;
    const repo = new SqliteTokenRepository(':memory:');
    await repo.save(token(SHOWN));
    await repo.save(token(HIDDEN));
    expect((await repo.findAll()).map((t) => t.address.toLowerCase())).toEqual([SHOWN]);
    expect(await repo.findByAddress(HIDDEN)).not.toBeNull();
  });

  it('keeps hidden tokens in the full scan indexers and keepers use', async () => {
    process.env.HIDDEN_TOKENS = HIDDEN;
    for (const repo of [new InMemoryTokenRepository(), new SqliteTokenRepository(':memory:')]) {
      await repo.save(token(SHOWN));
      await repo.save(token(HIDDEN));
      const all = (await findAllTokens(repo)).map((t) => t.address.toLowerCase()).sort();
      expect(all).toEqual([SHOWN, HIDDEN.toLowerCase()].sort());
    }
  });
});
