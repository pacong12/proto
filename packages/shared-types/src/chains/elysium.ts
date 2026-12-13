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

/**
 * Goton's mainnet deployment (contracts/script/elysium/DeployElysium.s.sol). Testnet has no
 * defaults: its addresses come from the environment, and the network stays disabled without them.
 */
const ELYSIUM_MAINNET = {
  ELYSIUM_V4_FACTORY_ADDRESS: '0xf08b4B11568d4ca962e8C71A1B28d6051b405E51',
  ELYSIUM_MEME_HOOK: '0x0bEEbD2FF17C13943cB33a0249F7ae357786e0Cc',
  ELYSIUM_V4_ROUTER: '0xdB96B5d3AEcC96643D2b95BeC4ebce6ab6ca54ff',
  ELYSIUM_V4_BUYBACK: '0x9b37b4B247036797A9f58b2cdC22dC9CeD0005e7',
  ELYSIUM_LIMIT_ORDERS: '0x64E912BfA84FB6166c2e6BdAc7720346C7837BF0',
  ELYSIUM_TEAM_SPLITTER_FACTORY: '0xE59745F05aA40103bA8d87891b53A28FCbB3B1EB',
} as const;

/** A contract address: the environment first, then the mainnet deployment, else UNDEPLOYED. */
const envAddress = (key: keyof typeof ELYSIUM_MAINNET) =>
  getEnv(key, ELYSIUM_TESTNET ? UNDEPLOYED : ELYSIUM_MAINNET[key]) as `0x${string}`;

/**
 * Elysium (Chain ID: 99901), Kinetiq's Arbitrum Orbit L2 settling to HyperEVM. Native gas is HYPE
 * (18 decimals).
 *
 * Launch model: in-pool Uniswap v4 quoted in native HYPE (LaunchpadV2FactoryElysium, the Arc model).
 * Values below mirror `ELYSIUM_MATH_CONFIG` in @goton/math-sdk (kept in sync by chain-registry.spec.ts).
 *
 * Goton's contracts default to the mainnet deployment above; ELYSIUM_V4_FACTORY_ADDRESS,
 * ELYSIUM_MEME_HOOK, ELYSIUM_V4_ROUTER and ELYSIUM_V4_BUYBACK override them. On testnet the
 * network stays disabled until the factory is set (see `isChainEnabled`).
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
  // Mainnet falls back to another keyless endpoint; testnet never falls back to mainnet ones.
  // dRPC's free plan is left out: it caps eth_getLogs at 100 blocks, below maxLogBlockRange.
  // Both public endpoints are shared; set ELYSIUM_RPC_URL to a provider endpoint in production.
  rpcUrls: ELYSIUM_TESTNET
    ? [getEnv('ELYSIUM_RPC_URL', ELYSIUM_DEFAULT_RPC)]
    : [
        getEnv('ELYSIUM_RPC_URL', ELYSIUM_DEFAULT_RPC),
        ELYSIUM_DEFAULT_RPC,
        'https://elysium-rpc.publicnode.com',
      ],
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
  quoteIcon: '/tokens/hype.svg',
  // HYPE trades far below ETH, so ETH's 0.01-0.5 presets would be cents.
  buyPresets: ['0.5', '1', '5', '10'],
  quotePriceFeed: { coingeckoId: 'hyperliquid', coinbasePair: 'HYPE-USD' },
  keeper: {
    minQuote: getEnvBigInt('KEEPER_MIN_QUOTE_ELYSIUM', 20_000_000_000_000_000n), // 0.02 HYPE
    minGasWei: 10_000_000_000_000_000n, // 0.01 HYPE
  },
  externalSwapTokens: [
    { address: NATIVE_CURRENCY, symbol: 'HYPE', decimals: 18 },
    { address: '0xbA876237B0F021A6c6D852d6c26E107997cC5E81', symbol: 'WHYPE', decimals: 18 },
    { address: '0xb47c4C8F73F009CC0C0d3f92B388d13E293F0B65', symbol: 'USDC', decimals: 6 },
    { address: '0x3BdE42a1dA8F1D95564f2c4a51a0cF73a725674C', symbol: 'USDT0', decimals: 6 },
  ],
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
    // The retired testing stack's limit orders: still indexed so open orders fill or can be cancelled.
    limitOrdersPrevious: getEnvAddresses(
      'ELYSIUM_LIMIT_ORDERS_PREVIOUS',
      '0xdDF10ebBC052362e97BfAF4d2EF4339659dD12A3',
    ),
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
    uniswapTradingRouter: getEnv(
      'ELYSIUM_UNISWAP_TRADING_ROUTER',
      ELYSIUM_TESTNET ? UNDEPLOYED : '0xA13f7611115752DEB2B13813BDDE16A5073e4b45',
    ) as `0x${string}`,
    officialToken: ELYSIUM_TESTNET ? undefined : '0xE3060d51F616C1A4042D33ae57698333c3a17772',
    officialTokenRole: 'community',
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
