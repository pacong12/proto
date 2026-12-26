import { describe, it, expect } from 'vitest';
import { getChainMathConfig, getLaunchModel, CHAIN_MATH_CONFIGS } from '@goton/math-sdk';
import { CHAIN_ABIS, getChainAbis, getFactoryV2Abi } from '@goton/contracts-abi';
import {
  ALL_CHAINS,
  CHAINS,
  ELYSIUM_NETWORK,
  INK_NETWORK,
  NATIVE_CURRENCY,
  UNDEPLOYED,
  rpcUrlsFor,
  isChainEnabled,
  poolQuoteOf,
  quoteIconOf,
  isTokenCurrency0,
  networksLabel,
  buyPresetsOf,
  protoV4PoolKeyFor,
  DEFAULT_NETWORK,
  SUPPORTED_CHAINS,
  ROBINHOOD_NETWORK,
  ARC_NETWORK,
  ARC_PROTO_CURVE_ADDRESS,
  resolveNetworkByParam,
  resolveTokenNetwork,
  nativeWeiPerQuoteUnit,
  stableQuoteUsd,
  toViemChain,
} from '../src';

/**
 * Guards the "one module per chain + one registry line" contract: a chain added to
 * one package but forgotten in another fails here instead of at runtime.
 */
describe('chain registry', () => {
  it('has unique chain IDs and slugs', () => {
    expect(new Set(CHAINS.map((c) => c.chainId)).size).toBe(CHAINS.length);
    expect(new Set(CHAINS.map((c) => c.slug)).size).toBe(CHAINS.length);
    expect(Object.keys(SUPPORTED_CHAINS)).toHaveLength(CHAINS.length);
    expect(DEFAULT_NETWORK).toBe(CHAINS[0]);
  });

  it('registers the same chains in shared-types, math-sdk and contracts-abi', () => {
    // Testnets (Arc 5042002, Elysium 99801, Ink Sepolia 763373) are registered for math and ABIs
    // whether or not ARC_CHAIN_ID / ELYSIUM_CHAIN_ID / INK_CHAIN_ID selects them.
    const ids = (list: readonly { chainId: number }[]) =>
      list
        .map((c) => c.chainId)
        .filter((id) => id !== 5042002 && id !== 99801 && id !== 763373)
        .sort();
    expect(ids(CHAIN_MATH_CONFIGS)).toEqual(ids(ALL_CHAINS));
    expect(ids(CHAIN_ABIS)).toEqual(ids(ALL_CHAINS));
  });

  it.each(ALL_CHAINS.map((c) => [c.slug, c] as const))(
    '%s: math-sdk matches network config',
    (slug, net) => {
      const math = getChainMathConfig(net.chainId);
      expect(math?.slug).toBe(slug);
      expect(math?.quoteSymbol).toBe(net.nativeCurrency.symbol);
      expect(math?.totalSupply).toBe(net.launchConfigV2?.supply);
      expect(math?.curveSupply).toBe(net.launchConfigV2?.curveTokenAllocation);
      expect(math?.virtualQuoteReserve).toBe(net.launchConfigV2?.virtualReserveWei);
      expect(math?.minPrebuy).toBe(net.launchConfigV2?.minPrebuyWei);
      expect(math?.graduationTarget).toBe(net.launchConfigV2?.graduationTargetWei);
      expect(math?.graduationTarget).toBe(net.launchConfig.graduationThresholdWei);
    },
  );

  it.each(ALL_CHAINS.map((c) => [c.slug, c] as const))(
    '%s: contracts-abi slug matches',
    (slug, net) => {
      expect(CHAIN_ABIS.find((a) => a.chainId === net.chainId)?.slug).toBe(slug);
      expect(getFactoryV2Abi(net.chainId)).toBe(
        CHAIN_ABIS.find((a) => a.chainId === net.chainId)?.factoryV2,
      );
    },
  );
});

describe('enabling networks', () => {
  it('serves only networks whose launch factory is deployed by default', () => {
    // Elysium mainnet ships with its deployed factory, so it is served like Arc.
    expect(isChainEnabled(ELYSIUM_NETWORK, '')).toBe(true);
    expect(CHAINS).toContain(ELYSIUM_NETWORK);
    expect(isChainEnabled(ARC_NETWORK, '')).toBe(true);
    expect(CHAINS).toEqual(ALL_CHAINS.filter((net) => isChainEnabled(net)));
  });

  it('follows ENABLED_CHAINS when it is set', () => {
    expect(isChainEnabled(ELYSIUM_NETWORK, 'robinhood, Elysium')).toBe(true);
    expect(isChainEnabled(ARC_NETWORK, 'robinhood, elysium')).toBe(false);
  });

  it('serves Ink mainnet with its deployed contracts', () => {
    expect(INK_NETWORK.contracts.factoryV2).toBe('0x0f1E83F30f69e11ffF5827813B66a0168d8B3fEf');
    expect(INK_NETWORK.contracts.memeHook).toBe('0xcb09e7188198b1419e3d2d3875EDa833D133A0cC');
    expect(INK_NETWORK.contracts.router).toBe('0x73487Dc20dbD4086e3a679f98634BaA6B273C4b0');
    expect(INK_NETWORK.contracts.buyback).toBe('0xc705CD4A255c6e59446Ae649F8786d8E94b4bA64');
    // Limit orders and the team splitter factory are not on Ink yet.
    expect(INK_NETWORK.contracts.limitOrders).toBe(UNDEPLOYED);
    expect(INK_NETWORK.contracts.teamSplitterFactory).toBe(UNDEPLOYED);
    expect(isChainEnabled(INK_NETWORK, '')).toBe(true);
    expect(CHAINS).toContain(INK_NETWORK);
    expect(isChainEnabled(INK_NETWORK, 'robinhood,elysium')).toBe(false);
  });
});

describe('ink in-pool v4 network', () => {
  it('quotes pools in native ETH through the in-pool factory', () => {
    expect(getChainMathConfig(INK_NETWORK.chainId)?.model).toBe('v4-in-pool');
    expect(getLaunchModel(INK_NETWORK.chainId)).toBe('v4-in-pool');
    expect(poolQuoteOf(INK_NETWORK)).toBe(NATIVE_CURRENCY);
    expect(nativeWeiPerQuoteUnit(INK_NETWORK)).toBe(1n);
    expect(stableQuoteUsd(INK_NETWORK)).toBeNull();
    expect(getFactoryV2Abi(INK_NETWORK.chainId)).toBe(getFactoryV2Abi(ARC_NETWORK.chainId));
  });

  it('falls back to Ink public RPCs that serve 1,000-block log ranges', () => {
    const urls = rpcUrlsFor(INK_NETWORK);
    expect(urls[0]).toBe(INK_NETWORK.rpcUrl);
    expect(urls).toContain('https://rpc-gel.inkonchain.com');
    expect(urls.some((u) => u.includes('drpc'))).toBe(false);
    expect(INK_NETWORK.maxLogBlockRange).toBeLessThanOrEqual(1_000);
  });

  it('charges a launch fee instead of a mandatory prebuy', () => {
    expect(INK_NETWORK.launchConfig.launchFeeWei).toBe(500_000_000_000_000n);
    expect(INK_NETWORK.launchConfigV2?.minPrebuyWei).toBe(0n);
  });

  it('shares math and ABIs with Ink Sepolia', () => {
    expect(getChainMathConfig(763373)?.slug).toBe('ink');
    expect(getChainAbis(763373).slug).toBe('ink');
  });
});

describe('elysium in-pool v4 network', () => {
  it('falls back to a second keyless mainnet RPC that serves full log ranges', () => {
    const urls = rpcUrlsFor(ELYSIUM_NETWORK);
    expect(urls[0]).toBe(ELYSIUM_NETWORK.rpcUrl);
    expect(urls).toContain('https://elysium-rpc.publicnode.com');
    // dRPC's free plan caps eth_getLogs at 100 blocks, below maxLogBlockRange.
    expect(urls.some((url) => url.includes('drpc'))).toBe(false);
  });

  it('quotes pools in native HYPE through the in-pool factory', () => {
    expect(getChainMathConfig(ELYSIUM_NETWORK.chainId)?.model).toBe('v4-in-pool');
    expect(poolQuoteOf(ELYSIUM_NETWORK)).toBe(NATIVE_CURRENCY);
    expect(nativeWeiPerQuoteUnit(ELYSIUM_NETWORK)).toBe(1n);
    expect(stableQuoteUsd(ELYSIUM_NETWORK)).toBeNull();
    expect(getFactoryV2Abi(ELYSIUM_NETWORK.chainId)).toBe(getFactoryV2Abi(ARC_NETWORK.chainId));
  });

  it('builds a pool key with native HYPE as currency0 once the hook is set', () => {
    const token = '0x1111111111111111111111111111111111111111' as const;
    const unset = {
      ...ELYSIUM_NETWORK,
      contracts: { ...ELYSIUM_NETWORK.contracts, memeHook: UNDEPLOYED },
    };
    expect(protoV4PoolKeyFor(unset, token)).toBeNull();
    expect(protoV4PoolKeyFor(ELYSIUM_NETWORK, token)).toMatchObject({
      currency0: NATIVE_CURRENCY,
      currency1: token,
      hooks: ELYSIUM_NETWORK.contracts.memeHook,
    });
  });
});

describe('pool quote currency', () => {
  it('is native ETH on Robinhood and the USDC ERC-20 on Arc', () => {
    expect(poolQuoteOf(ROBINHOOD_NETWORK)).toBe(NATIVE_CURRENCY);
    expect(poolQuoteOf(ARC_NETWORK)).toBe(ARC_NETWORK.contracts.weth);
  });
});

describe('arc in-pool v4 network', () => {
  it('uses Uniswap v4 only', () => {
    expect(getChainMathConfig(ARC_NETWORK.chainId)?.model).toBe('v4-in-pool');
    const c = ARC_NETWORK.contracts;
    expect([c.uniswapV3Factory, c.positionManager, c.swapRouter, c.quoterV2]).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
    expect(c.poolManagerV4).toBeDefined();
    expect(c.universalRouter).toBeDefined();
    expect(c.permit2).toBeDefined();
    expect(c.weth).toBe(c.canonicalUsdc);
    expect(ARC_NETWORK.launchConfig.launchFeeWei).toBe(0n);
  });

  it('still resolves tokens from the legacy curve factory to Arc', () => {
    expect(resolveTokenNetwork({ poolAddress: '0xf94d16c9E90fCd55b75D318d0104269146612abF' })).toBe(
      ARC_NETWORK,
    );
  });
});

describe('resolvers', () => {
  it('resolves route params by chain ID, slug, name and native symbol', () => {
    for (const net of CHAINS) {
      expect(resolveNetworkByParam(String(net.chainId))).toBe(net);
      expect(resolveNetworkByParam(net.slug.toUpperCase())).toBe(net);
      expect(resolveNetworkByParam(net.name)).toBe(net);
      // A shared native symbol (ETH on Robinhood Chain and Ink) resolves to the first network.
      const firstWithSymbol = CHAINS.find(
        (other) => other.nativeCurrency.symbol === net.nativeCurrency.symbol,
      );
      expect(resolveNetworkByParam(net.nativeCurrency.symbol)).toBe(firstWithSymbol);
    }
    expect(resolveNetworkByParam('unknown')).toBe(DEFAULT_NETWORK);
    expect(resolveNetworkByParam(null)).toBe(DEFAULT_NETWORK);
  });

  it('resolves tokens by chainId, paired token, factory and known addresses', () => {
    expect(resolveTokenNetwork({ chainId: ARC_NETWORK.chainId })).toBe(ARC_NETWORK);
    expect(resolveTokenNetwork({ pairedToken: ARC_NETWORK.contracts.weth.toUpperCase() })).toBe(
      ARC_NETWORK,
    );
    expect(resolveTokenNetwork({ curveAddress: ROBINHOOD_NETWORK.contracts.factory })).toBe(
      ROBINHOOD_NETWORK,
    );
    expect(resolveTokenNetwork({ curveAddress: ARC_PROTO_CURVE_ADDRESS })).toBe(ARC_NETWORK);
    expect(resolveTokenNetwork({ poolAddress: '0x00689B589ADD3EE1995E26E7F4E5CBF262486EB4' })).toBe(
      ARC_NETWORK,
    );
    expect(resolveTokenNetwork(null, ARC_NETWORK.chainId)).toBe(ARC_NETWORK);
    expect(resolveTokenNetwork({ poolAddress: '0xdead' })).toBe(DEFAULT_NETWORK);
  });
});

describe('network helpers', () => {
  it('reads the launch model from math-sdk', () => {
    expect(getLaunchModel(ROBINHOOD_NETWORK.chainId)).toBe('bonding-curve');
    expect(getLaunchModel(ARC_NETWORK.chainId)).toBe('v4-in-pool');
    expect(getLaunchModel(1)).toBe('bonding-curve');
  });

  it('converts native wei to quote-token units', () => {
    expect(nativeWeiPerQuoteUnit(ROBINHOOD_NETWORK)).toBe(1n);
    expect(nativeWeiPerQuoteUnit(ARC_NETWORK)).toBe(10n ** 12n);
  });

  it('pegs stablecoin quotes to $1 and leaves ETH floating', () => {
    expect(stableQuoteUsd(ARC_NETWORK)).toBe(1);
    expect(stableQuoteUsd(ROBINHOOD_NETWORK)).toBeNull();
  });

  it.each(CHAINS.map((c) => [c.slug, c] as const))('%s: builds its viem chain', (_slug, net) => {
    const chain = toViemChain(net);
    expect(chain.id).toBe(net.chainId);
    expect(chain.rpcUrls.default.http[0]).toBe(net.rpcUrl);
    expect(new Set(chain.rpcUrls.default.http).size).toBe(chain.rpcUrls.default.http.length);
    expect(chain.blockExplorers?.default).toEqual({
      name: net.blockExplorerName,
      url: net.blockExplorer,
    });
  });
});

describe('Elysium testnet', () => {
  it('shares Elysium mainnet ABIs and math', () => {
    expect(getChainAbis(99801).factoryV2).toBe(getChainAbis(99901).factoryV2);
    expect(getChainMathConfig(99801)?.slug).toBe('elysium');
    expect(getLaunchModel(99801)).toBe('v4-in-pool');
  });
});

describe('Arc testnet', () => {
  it('shares Arc mainnet ABIs and math', () => {
    expect(getChainAbis(5042002).factoryV2).toBe(getChainAbis(5042).factoryV2);
    expect(getChainMathConfig(5042002)?.slug).toBe('arc');
    expect(getLaunchModel(5042002)).toBe(getLaunchModel(5042));
  });
});

describe('Arc RPC fallbacks', () => {
  it('Arc mainnet falls back only to mainnet endpoints', () => {
    // ARC_CHAIN_ID is unset in tests: the Arc network is mainnet.
    expect(ARC_NETWORK.rpcUrls.every((u) => !u.includes('testnet'))).toBe(true);
    expect(ARC_NETWORK.rpcUrls.length).toBeGreaterThan(1);
  });
});

describe('quote display', () => {
  it('uses the stablecoin icon and presets for Arc and ETH for Robinhood', () => {
    expect(quoteIconOf(ARC_NETWORK)).toBe('/tokens/usdc.svg');
    expect(buyPresetsOf(ARC_NETWORK)).toEqual(['10', '50', '100', '500']);
    expect(quoteIconOf(ROBINHOOD_NETWORK)).toBe('/tokens/eth.svg');
    expect(buyPresetsOf(ROBINHOOD_NETWORK)).toEqual(['0.01', '0.05', '0.1', '0.5']);
  });

  it('gives Elysium its own HYPE icon and presets', () => {
    expect(quoteIconOf(ELYSIUM_NETWORK)).toBe('/tokens/hype.svg');
    expect(buyPresetsOf(ELYSIUM_NETWORK)).toEqual(['0.5', '1', '5', '10']);
  });
});

describe('networksLabel', () => {
  it('joins short names with commas and a final ampersand', () => {
    expect(networksLabel([ROBINHOOD_NETWORK])).toBe('Robinhood Chain');
    expect(networksLabel([ROBINHOOD_NETWORK, ARC_NETWORK])).toBe('Robinhood Chain & Arc');
    expect(networksLabel([ROBINHOOD_NETWORK, ARC_NETWORK, ELYSIUM_NETWORK])).toMatch(
      /^Robinhood Chain, Arc & Elysium/,
    );
  });
});

describe('isTokenCurrency0', () => {
  it('puts the token after a native quote even when its address sorts below the wrapped token', () => {
    const low = '0x0000000000000000000000000000000000000001';
    expect(isTokenCurrency0(low, ELYSIUM_NETWORK)).toBe(false);
    expect(isTokenCurrency0(low, ROBINHOOD_NETWORK)).toBe(false);
  });

  it('orders the token against an ERC-20 quote by address', () => {
    expect(isTokenCurrency0('0x0000000000000000000000000000000000000001', ARC_NETWORK)).toBe(true);
    expect(isTokenCurrency0('0xffffffffffffffffffffffffffffffffffffffff', ARC_NETWORK)).toBe(false);
  });
});
