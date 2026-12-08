import { describe, expect, it, vi } from 'vitest';
import * as sourceAbis from '@goton/contracts-abi';
import * as sdkAbis from '../src/abis';
import { GOTON_CHAINS } from '../src/chains';

/**
 * The SDK ships its own copy of the ABIs and addresses, so the published package needs no private
 * workspace package. These tests fail as soon as the copy drifts from the source of truth.
 */
describe('ABIs match @goton/contracts-abi', () => {
  for (const name of Object.keys(sdkAbis) as (keyof typeof sdkAbis)[]) {
    it(`${name} is current (run \`bun run sync-abis\` in packages/sdk if not)`, () => {
      expect(sdkAbis[name]).toEqual((sourceAbis as Record<string, unknown>)[name]);
    });
  }
});

describe('chain table matches @goton/shared-types defaults', async () => {
  // Load shared-types without any address overrides from the environment, so the comparison is
  // against the defaults that ship in the code.
  for (const key of Object.keys(process.env)) {
    if (/^(VITE_)?(ROBINHOOD|ARC|ELYSIUM)_/.test(key)) vi.stubEnv(key, '');
  }
  vi.resetModules();
  const shared = await import('@goton/shared-types');
  const networks = {
    4663: shared.ROBINHOOD_NETWORK,
    5042: shared.ARC_NETWORK,
    99901: shared.ELYSIUM_NETWORK,
  } as const;
  vi.unstubAllEnvs();

  for (const chain of GOTON_CHAINS) {
    it(`${chain.name} (${chain.chainId})`, () => {
      const net = networks[chain.chainId as keyof typeof networks];
      expect(net, `no shared-types network for ${chain.chainId}`).toBeDefined();
      const c = net.contracts;
      expect(chain.slug).toBe(net.slug);
      expect(chain.nativeCurrency.symbol).toBe(net.nativeCurrency.symbol);
      expect(chain.quoteDecimals).toBe(net.quoteTokenDecimals);
      expect(chain.poolQuote.toLowerCase()).toBe(shared.poolQuoteOf(net).toLowerCase());
      expect(chain.nativeScale).toBe(shared.nativeWeiPerQuoteUnit(net));
      expect(chain.contracts).toEqual({
        factory: c.factory,
        ...(chain.model === 'bonding-curve' ? { graduator: c.graduator } : {}),
        hook: c.memeHook,
        router: c.router,
        buyback: c.buyback,
        limitOrders: c.limitOrders,
        teamSplitterFactory: c.teamSplitterFactory,
        poolManager: c.poolManagerV4,
      });
    });
  }
});
