import { NATIVE_CURRENCY, UNDEPLOYED, type NetworkConfig } from './types';
import { getEnv, getEnvAddresses, getEnvBigInt } from './env';

/** Ink mainnet; INK_CHAIN_ID=763373 points the network at Ink Sepolia. */
export const INK_CHAIN_ID = (getEnv('INK_CHAIN_ID', '57073') === '763373' ? 763373 : 57073) as
  57073 | 763373;
const INK_TESTNET = INK_CHAIN_ID === 763373;
const INK_DEFAULT_RPC = INK_TESTNET
  ? 'https://rpc-gel-sepolia.inkonchain.com'
  : 'https://rpc-qnd.inkonchain.com';

/** WETH, the OP Stack predeploy (same address on mainnet and Sepolia). */
const INK_WETH = '0x4200000000000000000000000000000000000006' as `0x${string}`;

/** Launch position parameters (same values as INK_MATH_CONFIG in @goton/math-sdk). */
const INK_LAUNCH_LIQUIDITY = 41100304256121642060962n;
const INK_INITIAL_SQRT_PRICE_X96 = 1927678248329847372080333878109930n;
const INK_BOND_SQRT_PRICE_X96 = 452208823828820877128869311320775n;
const INK_GRADUATION_TARGET_WEI = 5_511_645_232_546_702_261n;

/**
 * Goton's mainnet deployment (contracts/script/ink/DeployInk.s.sol, owned by the team Safe): the
 * second stack, deployed 2026-12-26, whose tokens expose aggregator metadata and lock their tax.
 * Limit orders and the team splitter factory are not deployed on Ink yet. Testnet has no
 * defaults: its addresses come from the environment, and the network stays disabled without them.
 */
const INK_MAINNET: Record<string, string> = {
  INK_V4_FACTORY_ADDRESS: '0x530905DEeF3e99A8fA3F9290454550adEf70Cf88',
  INK_MEME_HOOK: '0xa4Cc43fD5238a0894D7682fb31BCBdA1954b60Cc',
  INK_V4_ROUTER: '0xD097E412ea2A914B0caccdaAe560bECE11285342',
  INK_V4_BUYBACK: '0x8C6BE1E7ab15B01054CC8C88dB4d3244de9b5F56',
};

/**
 * The first Ink stack (factory 0x0f1E83F30f69e11ffF5827813B66a0168d8B3fEf, hook 0xcb09…a0cC,
 * buyback 0xc705…bA64). Its two tokens keep that hook and buyback; the router is generic.
 */
const INK_FIRST_STACK = {
  memeHook: '0xcb09e7188198b1419e3d2d3875EDa833D133A0cC',
  buyback: '0xc705CD4A255c6e59446Ae649F8786d8E94b4bA64',
} as const;
const INK_LEGACY_V4_TOKENS = {
  // GOTON
  '0xf209eb05e9e0b9a7119845868ffe9c4a27330ed4': INK_FIRST_STACK,
  // GOTON (GTN)
  '0x6a627043f8670a5c94a790451b3f2a3239f25d1c': INK_FIRST_STACK,
} as const;

/** A contract address: the environment first, then the mainnet deployment, else UNDEPLOYED. */
const envAddress = (key: string) =>
  getEnv(key, INK_TESTNET ? UNDEPLOYED : (INK_MAINNET[key] ?? UNDEPLOYED)) as `0x${string}`;

/**
 * Ink (Chain ID: 57073), Kraken's OP Stack L2 settling to Ethereum. Native gas is ETH.
 *
 * Launch model: in-pool Uniswap v4 quoted in native ETH (LaunchpadV2FactoryInk, the Arc model, the
 * same shape as Elysium). Values below mirror `INK_MATH_CONFIG` in @goton/math-sdk (kept in sync by
 * chain-registry.spec.ts).
 */
export const INK_NETWORK: NetworkConfig = {
  chainId: INK_CHAIN_ID,
  slug: 'ink',
  aliases: ['kraken'],
  name: INK_TESTNET ? 'Ink Sepolia' : 'Ink',
  icon: '/chains/ink.svg',
  nativeCurrency: {
    name: 'Ether',
    symbol: 'ETH',
    decimals: 18,
  },
  rpcUrl: getEnv('INK_RPC_URL', INK_DEFAULT_RPC),
  // Mainnet falls back to Ink's other public endpoints; testnet never falls back to mainnet ones.
  // dRPC's free plan is left out: it caps eth_getLogs at 100 blocks.
  rpcUrls: INK_TESTNET
    ? [getEnv('INK_RPC_URL', INK_DEFAULT_RPC)]
    : [
        getEnv('INK_RPC_URL', INK_DEFAULT_RPC),
        INK_DEFAULT_RPC,
        'https://rpc-gel.inkonchain.com',
        'https://ink-rpc.publicnode.com',
      ],
  // rpc-gel.inkonchain.com rejects eth_getLogs ranges over 1,000 blocks.
  maxLogBlockRange: 1_000,
  blockTimeMs: 1_000,
  indexerPollMs: { active: 1_000, idle: 2_000 },
  blockExplorer: getEnv(
    'INK_BLOCK_EXPLORER_URL',
    INK_TESTNET ? 'https://explorer-sepolia.inkonchain.com' : 'https://explorer.inkonchain.com',
  ),
  blockExplorerName: 'Ink Explorer',
  quoteTokenDecimals: 18, // native ETH
  poolQuote: NATIVE_CURRENCY,
  quotePriceFeed: { coingeckoId: 'ethereum', coinbasePair: 'ETH-USD' },
  keeper: {
    minQuote: getEnvBigInt('KEEPER_MIN_QUOTE_INK', 1_000_000_000_000_000n), // 0.001 ETH
    minGasWei: 200_000_000_000_000n, // 0.0002 ETH
  },
  externalSwapTokens: INK_TESTNET
    ? undefined
    : [
        { address: NATIVE_CURRENCY, symbol: 'ETH', decimals: 18 },
        { address: INK_WETH, symbol: 'WETH', decimals: 18 },
        { address: '0x2D270e6886d130D724215A266106e6832161EAEd', symbol: 'USDC', decimals: 6 },
        { address: '0x0200C29006150606B650577BBE7B6248F58470c1', symbol: 'USDT0', decimals: 6 },
      ],
  contracts: {
    factory: envAddress('INK_V4_FACTORY_ADDRESS'),
    factoryV2: envAddress('INK_V4_FACTORY_ADDRESS'),
    // LP is locked as a factory-owned v4 position; there is no separate locker.
    locker: UNDEPLOYED,
    // Holder dividends are paid by a per-token GotonFeeSplitter.
    holderFeeDistributor: UNDEPLOYED,
    weth: getEnv('INK_WETH', INK_WETH) as `0x${string}`,
    memeHook: envAddress('INK_MEME_HOOK'),
    router: envAddress('INK_V4_ROUTER'),
    buyback: envAddress('INK_V4_BUYBACK'),
    legacyV4Tokens: INK_TESTNET ? undefined : INK_LEGACY_V4_TOKENS,
    limitOrders: envAddress('INK_LIMIT_ORDERS'),
    limitOrdersPrevious: getEnvAddresses('INK_LIMIT_ORDERS_PREVIOUS', ''),
    teamSplitterFactory: envAddress('INK_TEAM_SPLITTER_FACTORY'),
    // Uniswap v4 on mainnet (Uniswap's v4 deployments page); Sepolia must set its own.
    poolManagerV4: getEnv(
      'INK_POOL_MANAGER_V4',
      INK_TESTNET ? UNDEPLOYED : '0x360E68faCcca8cA495c1B759Fd9EEe466db9FB32',
    ) as `0x${string}`,
    positionManagerV4: getEnv(
      'INK_POSITION_MANAGER_V4',
      INK_TESTNET ? UNDEPLOYED : '0x1b35d13a2E2528f192637F14B05f0Dc0e7dEB566',
    ) as `0x${string}`,
    permit2: getEnv('INK_PERMIT2', '0x000000000022D473030F116dDEE9F6B43aC78BA3') as `0x${string}`,
    // Universal Router 2.1.2, the version the API asks the Uniswap Trading API for.
    uniswapTradingRouter: getEnv(
      'INK_UNISWAP_TRADING_ROUTER',
      INK_TESTNET ? UNDEPLOYED : '0x661E93cca42AfacB172121EF892830cA3b70F08d',
    ) as `0x${string}`,
  },
  launchConfigV2: {
    supply: 1_000_000_000n * 10n ** 18n,
    // Tokens bought by graduation: L * (sqrtP_open - sqrtP_bond) / 2^96
    curveTokenAllocation:
      (INK_LAUNCH_LIQUIDITY * (INK_INITIAL_SQRT_PRICE_X96 - INK_BOND_SQRT_PRICE_X96)) / 2n ** 96n,
    virtualReserveWei: 1_689_235_009_945_770_764n, // opening market cap ≈ 1.689 ETH (tick 202000)
    graduationTargetWei: INK_GRADUATION_TARGET_WEI, // ETH to reach bond tick 173000 (≈ 30.70 ETH FDV)
    platformFeeBps: 100, // 1% v4 pool fee
    snipeTaxMaxBps: 9900, // 99% decaying anti-snipe (hook, first 3 seconds)
    minPrebuyWei: 0n, // optional prebuy: Ink charges the launch fee instead
  },
  launchConfig: {
    supply: 1_000_000_000n * 10n ** 18n,
    poolFee: 10000,
    // Paid to the protocol on every launch instead of a mandatory prebuy (DeployInk's default).
    launchFeeWei: getEnvBigInt('INK_LAUNCH_FEE_WEI', 500_000_000_000_000n), // 0.0005 ETH
    graduationThresholdWei: INK_GRADUATION_TARGET_WEI,
    antiSnipeBlocks: 0, // anti-snipe is time-based in the hook
    maxHoldPercent: 100, // no wallet cap; creator prebuy is capped at 5% of supply
    maxBuyPercent: 5,
    protocolFeeSharePercent: 20, // protocolFeeBps on the factory, read on chain
    creatorFeeSharePercent: 80,
  },
};
