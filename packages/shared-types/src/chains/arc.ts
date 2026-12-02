import { UNDEPLOYED, type NetworkConfig } from './types';
import { getEnv, getEnvAddresses, getEnvBigInt } from './env';

/** Canonical Goton curve address for Arc Network (legacy bonding-curve launches). */
export const ARC_PROTO_CURVE_ADDRESS = getEnv(
  'ARC_PROTO_CURVE_ADDRESS',
  '0x6c1c1a77771bf8961e27ea5b21f575eb17a7626e',
) as `0x${string}`;

/** Arc mainnet; ARC_CHAIN_ID=5042002 points the Arc network at Arc testnet (local testing). */
export const ARC_CHAIN_ID = (getEnv('ARC_CHAIN_ID', '5042') === '5042002' ? 5042002 : 5042) as
  5042 | 5042002;
const ARC_DEFAULT_RPC =
  ARC_CHAIN_ID === 5042002 ? 'https://rpc.testnet.arc.network' : 'https://rpc.mainnet.arc.io';

/** Native USDC precompile-backed ERC-20 (6 decimals); also the quote currency of every pool. */
const ARC_USDC = '0x3600000000000000000000000000000000000000' as `0x${string}`;

/** In-pool v4 launch factory (LaunchpadV2FactoryArc). */
const ARC_V4_FACTORY = '0xd7Bf86061CC5637b2b854d61007f8fD7CD6f0980' as `0x${string}`;

/** Pre-v4 deployments kept so their tokens still resolve to Arc. */
const ARC_LEGACY_POOL_ADDRESS = '0x00689b589add3ee1995e26e7f4e5cbf262486eb4' as `0x${string}`;
const ARC_LEGACY_CURVE_FACTORY = '0xf94d16c9E90fCd55b75D318d0104269146612abF' as `0x${string}`;

/** Launch position parameters (same values as ARC_MATH_CONFIG in @goton/math-sdk). */
const ARC_LAUNCH_LIQUIDITY = 1575037795897358225n;
const ARC_INITIAL_SQRT_PRICE_X96 = 50302388120867331857465247907496697271n;
const ARC_BOND_SQRT_PRICE_X96 = 11800301107109846379556182205197121619n;

/**
 * Arc Network (Chain ID: 5042)
 * Circle Stablecoin L1. Native gas asset is USDC with 18 decimals in msg.value (1 ether = 1.00 USDC).
 *
 * Launch model: in-pool Uniswap v4 (Argus portal parameters). Tokens trade in their v4 pool from
 * the first block; there is no bonding-curve contract and no Uniswap V3 dependency. Values below
 * mirror `ARC_MATH_CONFIG` in @goton/math-sdk (kept in sync by chain-registry.spec.ts).
 *
 * Defaults are the v4 stack from contracts/script/arc/DeployArc.s.sol (deployed 2026-10-18); the
 * ARC_V4_FACTORY_ADDRESS / ARC_MEME_HOOK / ARC_V4_ROUTER / ARC_V4_BUYBACK / ARC_LIMIT_ORDERS env
 * variables override them.
 */
export const ARC_NETWORK: NetworkConfig = {
  chainId: ARC_CHAIN_ID,
  slug: 'arc',
  knownAddresses: [ARC_PROTO_CURVE_ADDRESS, ARC_LEGACY_POOL_ADDRESS, ARC_LEGACY_CURVE_FACTORY],
  name: 'Arc Network',
  shortName: 'Arc',
  icon: '/chains/arc.svg',
  nativeCurrency: {
    name: 'USD Coin',
    symbol: 'USDC',
    decimals: 18, // Arc EVM native USDC uses 18 decimals in msg.value (1 ether = 1.00 USDC)
  },
  rpcUrl: getEnv('ARC_RPC_URL', ARC_DEFAULT_RPC),
  // Mainnet falls back to other mainnet endpoints; testnet never falls back to mainnet ones.
  rpcUrls:
    ARC_CHAIN_ID === 5042002
      ? [getEnv('ARC_RPC_URL', ARC_DEFAULT_RPC)]
      : [
          getEnv('ARC_RPC_URL', ARC_DEFAULT_RPC),
          'https://rpc.blockdaemon.mainnet.arc.io',
          'https://rpc.drpc.mainnet.arc.io',
          'https://arc.drpc.org',
        ],
  // rpc.mainnet.arc.io answers eth_getLogs over 10,000 blocks but not 20,000, and rate-limits it
  // (about 70 a minute). The other endpoints cannot serve history: Blockdaemon prunes it and the
  // dRPC free plan takes about 100 blocks per request.
  maxLogBlockRange: 10_000,
  backfillRequestIntervalMs: 1_000,
  blockTimeMs: 500,
  // The RPC takes about 70 eth_getLogs a minute, and a cycle makes several.
  indexerPollMs: { active: 3_000, idle: 10_000 },
  blockExplorer: getEnv('ARC_BLOCK_EXPLORER_URL', 'https://explorer.arc.io'),
  blockExplorerName: 'ArcScan',
  quoteTokenDecimals: 6, // USDC ERC-20
  keeper: {
    minQuote: getEnvBigInt('KEEPER_MIN_QUOTE_ARC', 1_000_000n), // 1 USDC
    minGasWei: 200_000_000_000_000_000n, // 0.2 USDC (18-decimal native)
  },
  contracts: {
    factory: getEnv('ARC_V4_FACTORY_ADDRESS', ARC_V4_FACTORY) as `0x${string}`,
    factoryV2: getEnv('ARC_V4_FACTORY_ADDRESS', ARC_V4_FACTORY) as `0x${string}`,
    // LP is locked as a factory-owned v4 position; there is no separate locker.
    locker: UNDEPLOYED,
    // Holder dividends are paid by a per-token GotonFeeSplitter.
    holderFeeDistributor: UNDEPLOYED,
    weth: ARC_USDC,
    memeHook: getEnv(
      'ARC_MEME_HOOK',
      '0xb5C88A6101e6b979Ad63Bf5e6302dF8F031360Cc',
    ) as `0x${string}`,
    router: getEnv('ARC_V4_ROUTER', '0xD8Ec94F07f590F8Ceb620A8D17Bb555fBde366f1') as `0x${string}`,
    buyback: getEnv(
      'ARC_V4_BUYBACK',
      '0xb0C5fCBf9D0326cA2Ed0b2C49c5E754f36c78AFd',
    ) as `0x${string}`,
    limitOrders: getEnv(
      'ARC_LIMIT_ORDERS',
      '0x3983F223E7Ef0B3c24b3a8F76Db96ed4Bf349Ee6',
    ) as `0x${string}`,
    limitOrdersPrevious: getEnvAddresses('ARC_LIMIT_ORDERS_PREVIOUS'),
    teamSplitterFactory: getEnv(
      'ARC_TEAM_SPLITTER_FACTORY',
      '0x1F64014D2fA9B8Dd277E2Fbd6581553916175C09',
    ) as `0x${string}`,
    poolManagerV4: getEnv(
      'ARC_POOL_MANAGER_V4',
      '0x8366a39CC670B4001A1121B8F6A443A643e40951',
    ) as `0x${string}`,
    positionManagerV4: getEnv(
      'ARC_POSITION_MANAGER_V4',
      '0x6049c9a0e26405C0985f9E3685C87d0aE917f82B',
    ) as `0x${string}`,
    universalRouter: getEnv(
      'ARC_UNIVERSAL_ROUTER',
      '0x4fcA4a51Ab4F23A7447b3284fBd7D73289A89Fb1',
    ) as `0x${string}`,
    permit2: getEnv('ARC_PERMIT2', '0x000000000022D473030F116dDEE9F6B43aC78BA3') as `0x${string}`,
    canonicalUsdc: ARC_USDC,
  },
  launchConfigV2: {
    supply: 1_000_000_000n * 10n ** 18n,
    // Tokens bought by graduation: L * (sqrtP_open - sqrtP_bond) / 2^96
    curveTokenAllocation:
      (ARC_LAUNCH_LIQUIDITY * (ARC_INITIAL_SQRT_PRICE_X96 - ARC_BOND_SQRT_PRICE_X96)) / 2n ** 96n,
    virtualReserveWei: 2_480_744_058n * 10n ** 12n, // opening market cap ≈ $2,480.74 (tick 405400)
    graduationTargetWei: 8_094_185_287n * 10n ** 12n, // USDC to reach bond tick 376400 (≈ $45,079 FDV)
    platformFeeBps: 100, // 1% v4 pool fee
    snipeTaxMaxBps: 9900, // 99% decaying anti-snipe (hook, first 3 seconds)
    minPrebuyWei: 4_500_000_000_000_000_000n, // 4.50 USDC mandatory creator prebuy
  },
  launchConfig: {
    supply: 1_000_000_000n * 10n ** 18n,
    poolFee: 10000,
    launchFeeWei: 0n,
    graduationThresholdWei: 8_094_185_287n * 10n ** 12n,
    antiSnipeBlocks: 0, // anti-snipe is time-based in the hook
    maxHoldPercent: 100, // no wallet cap; creator prebuy is capped at 5% of supply
    maxBuyPercent: 5,
    protocolFeeSharePercent: 20, // protocolFeeBps on the factory, read on chain
    creatorFeeSharePercent: 80,
  },
};
