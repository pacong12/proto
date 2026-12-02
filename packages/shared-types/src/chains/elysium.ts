import { NATIVE_CURRENCY, UNDEPLOYED, type NetworkConfig } from './types';
import { getEnv, getEnvAddresses, getEnvBigInt } from './env';

/** Elysium mainnet; ELYSIUM_CHAIN_ID=99801 points the network at Elysium testnet. */
export const ELYSIUM_CHAIN_ID = (
  getEnv('ELYSIUM_CHAIN_ID', '99901') === '99801' ? 99801 : 99901
) as 99901 | 99801;
const ELYSIUM_TESTNET = ELYSIUM_CHAIN_ID === 99801;
const ELYSIUM_DEFAULT_RPC = ELYSIUM_TESTNET
  ? 'https://testnet-rpc.elysium.kinetiq.xyz'
  : 'https://rpc.elysium.kinetiq.xyz';

/** Wrapped HYPE (mainnet): the ERC-20 stand-in for native HYPE in listings and DEX feeds. */
const ELYSIUM_WHYPE = '0xbA876237B0F021A6c6D852d6c26E107997cC5E81' as `0x${string}`;

/** Launch position parameters (same values as ELYSIUM_MATH_CONFIG in @goton/math-sdk). */
const ELYSIUM_LAUNCH_LIQUIDITY = 173459393557747126646573n;
const ELYSIUM_INITIAL_SQRT_PRICE_X96 = 456753369703717676765742555242947n;
const ELYSIUM_BOND_SQRT_PRICE_X96 = 107148536988744448651341054798595n;
const ELYSIUM_GRADUATION_TARGET_WEI = 98_171_817_024_662_821_595n;

/** Optional contract address from the environment; UNDEPLOYED until it is set. */
const envAddress = (key: string) => getEnv(key, UNDEPLOYED) as `0x${string}`;

/**
 * Elysium (Chain ID: 99901), Kinetiq's Arbitrum Orbit L2 settling to HyperEVM. Native gas is HYPE
 * (18 decimals).
 *
 * Launch model: in-pool Uniswap v4 quoted in native HYPE (LaunchpadV2FactoryElysium, the Arc model).
 * Values below mirror `ELYSIUM_MATH_CONFIG` in @goton/math-sdk (kept in sync by chain-registry.spec.ts).
 *
 * Goton's contracts are set from the environment after running
 * contracts/script/elysium/DeployElysium.s.sol: ELYSIUM_V4_FACTORY_ADDRESS, ELYSIUM_MEME_HOOK,
 * ELYSIUM_V4_ROUTER, ELYSIUM_V4_BUYBACK. Until the factory is set the network stays disabled
 * (see `isChainEnabled`).
 */
export const ELYSIUM_NETWORK: NetworkConfig = {
  chainId: ELYSIUM_CHAIN_ID,
  slug: 'elysium',
  aliases: ['kinetiq', 'hype'],
  name: ELYSIUM_TESTNET ? 'Elysium Testnet' : 'Elysium',
  icon: '/chains/elysium.svg',
  nativeCurrency: {
    name: 'HYPE',
    symbol: 'HYPE',
    decimals: 18,
  },
  rpcUrl: getEnv('ELYSIUM_RPC_URL', ELYSIUM_DEFAULT_RPC),
  rpcUrls: [getEnv('ELYSIUM_RPC_URL', ELYSIUM_DEFAULT_RPC)],
  // The public RPC is shared by every user; set ELYSIUM_RPC_URL to a provider endpoint in production.
  maxLogBlockRange: 9_000,
  blockTimeMs: 100,
  indexerPollMs: { active: 1_000, idle: 2_000 },
  blockExplorer: getEnv(
    'ELYSIUM_BLOCK_EXPLORER_URL',
    ELYSIUM_TESTNET
      ? 'https://elysium.kinetiq.xyz/testnet-explorer'
      : 'https://elysium.kinetiq.xyz/explorer',
  ),
  blockExplorerName: 'Elysium Explorer',
  quoteTokenDecimals: 18, // native HYPE
  poolQuote: NATIVE_CURRENCY,
  // Placeholder until an official HYPE mark is added under public/tokens/.
  quoteIcon: '/chains/elysium.svg',
  // HYPE trades far below ETH, so ETH's 0.01-0.5 presets would be cents.
  buyPresets: ['0.5', '1', '5', '10'],
  quotePriceFeed: { coingeckoId: 'hyperliquid', coinbasePair: 'HYPE-USD' },
  keeper: {
    minQuote: getEnvBigInt('KEEPER_MIN_QUOTE_ELYSIUM', 20_000_000_000_000_000n), // 0.02 HYPE
    minGasWei: 10_000_000_000_000_000n, // 0.01 HYPE
  },
  contracts: {
    factory: envAddress('ELYSIUM_V4_FACTORY_ADDRESS'),
    factoryV2: envAddress('ELYSIUM_V4_FACTORY_ADDRESS'),
    // LP is locked as a factory-owned v4 position; there is no separate locker.
    locker: UNDEPLOYED,
    // Holder dividends are paid by a per-token GotonFeeSplitter.
    holderFeeDistributor: UNDEPLOYED,
    weth: getEnv('ELYSIUM_WHYPE', ELYSIUM_WHYPE) as `0x${string}`,
    memeHook: envAddress('ELYSIUM_MEME_HOOK'),
    router: envAddress('ELYSIUM_V4_ROUTER'),
    buyback: envAddress('ELYSIUM_V4_BUYBACK'),
    limitOrders: envAddress('ELYSIUM_LIMIT_ORDERS'),
    limitOrdersPrevious: getEnvAddresses('ELYSIUM_LIMIT_ORDERS_PREVIOUS'),
    teamSplitterFactory: envAddress('ELYSIUM_TEAM_SPLITTER_FACTORY'),
    // Uniswap v4 on mainnet; testnet has no PoolManager of its own, so it must be set.
    poolManagerV4: getEnv(
      'ELYSIUM_POOL_MANAGER_V4',
      ELYSIUM_TESTNET ? UNDEPLOYED : '0xE2e105d3F7209A9DA11f83cCf3E7398a753823F1',
    ) as `0x${string}`,
    positionManagerV4: getEnv(
      'ELYSIUM_POSITION_MANAGER_V4',
      ELYSIUM_TESTNET ? UNDEPLOYED : '0x1d1C51b9d07fD27d36412A2b66CC23D19Eb3E518',
    ) as `0x${string}`,
    permit2: getEnv(
      'ELYSIUM_PERMIT2',
      '0x000000000022D473030F116dDEE9F6B43aC78BA3',
    ) as `0x${string}`,
  },
  launchConfigV2: {
    supply: 1_000_000_000n * 10n ** 18n,
    // Tokens bought by graduation: L * (sqrtP_open - sqrtP_bond) / 2^96
    curveTokenAllocation:
      (ELYSIUM_LAUNCH_LIQUIDITY * (ELYSIUM_INITIAL_SQRT_PRICE_X96 - ELYSIUM_BOND_SQRT_PRICE_X96)) /
      2n ** 96n,
    virtualReserveWei: 30_088_161_213_421_405_382n, // opening market cap ≈ 30.09 HYPE (tick 173200)
    graduationTargetWei: ELYSIUM_GRADUATION_TARGET_WEI, // HYPE to reach bond tick 144200 (≈ 546.7 HYPE FDV)
    platformFeeBps: 100, // 1% v4 pool fee
    snipeTaxMaxBps: 9900, // 99% decaying anti-snipe (hook, first 3 seconds)
    minPrebuyWei: 50_000_000_000_000_000n, // 0.05 HYPE mandatory creator prebuy
  },
  launchConfig: {
    supply: 1_000_000_000n * 10n ** 18n,
    poolFee: 10000,
    launchFeeWei: 0n,
    graduationThresholdWei: ELYSIUM_GRADUATION_TARGET_WEI,
    antiSnipeBlocks: 0, // anti-snipe is time-based in the hook
    maxHoldPercent: 100, // no wallet cap; creator prebuy is capped at 5% of supply
    maxBuyPercent: 5,
    protocolFeeSharePercent: 20, // protocolFeeBps on the factory, read on chain
    creatorFeeSharePercent: 80,
  },
};
