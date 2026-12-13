import { NATIVE_CURRENCY, type NetworkConfig } from './types';
import { getEnv, getEnvAddresses, getEnvBigInt } from './env';

/**
 * Robinhood Chain (Chain ID: 4663)
 * EVM Layer 2 powered by Arbitrum Nitro stack.
 * Native gas asset: ETH (18 decimals).
 * Launch model: bonding curve, then permissionless graduation into a locked native-ETH Uniswap v4
 * pool via GotonV4Graduator. Set ROBINHOOD_FACTORY_V2_ADDRESS / ROBINHOOD_GRADUATOR /
 * ROBINHOOD_V4_HOOK / ROBINHOOD_V4_ROUTER after running contracts/script/robinhood/DeployRobinhoodV2.s.sol.
 * All addresses and parameters are read dynamically from environment variables (.env).
 */
export const ROBINHOOD_CHAIN_ID = 4663 as const;

export const ROBINHOOD_NETWORK: NetworkConfig = {
  chainId: ROBINHOOD_CHAIN_ID,
  slug: 'robinhood',
  name: 'Robinhood Chain',
  icon: '/chains/robinhood.svg',
  nativeCurrency: {
    name: 'Ether',
    symbol: 'ETH',
    decimals: 18,
  },
  rpcUrl: getEnv('ROBINHOOD_RPC_URL', 'https://rpc.mainnet.chain.robinhood.com'),
  // ROBINHOOD_RPC_URL first (a provider endpoint in production), then the official public RPC as
  // its fallback. Keyless third-party endpoints are left out (tested 2026-12-13): publicnode only
  // serves logs for the last ~100 blocks, dRPC and Tatum cap eth_getLogs at 100 blocks and thirdweb
  // rate-limits at once; none can catch up after a restart, and a lagging one can answer an empty
  // log range for blocks it has not seen yet.
  rpcUrls: [
    getEnv('ROBINHOOD_RPC_URL', 'https://rpc.mainnet.chain.robinhood.com'),
    'https://rpc.mainnet.chain.robinhood.com',
  ],
  // Several Indonesian ISPs block the RPC hostname; the app retries through goton.fun's worker.
  rpcProxyPath: '/rpc/robinhood',
  blockTimeMs: 250,
  // A block every 250ms: read new blocks every second while trading, every 2s when quiet.
  indexerPollMs: { active: 1_000, idle: 2_000 },
  blockExplorer: getEnv(
    'ROBINHOOD_BLOCK_EXPLORER_URL',
    getEnv('BLOCK_EXPLORER_URL', 'https://robinhoodchain.blockscout.com'),
  ),
  blockExplorerName: 'Blockscout',
  quoteTokenDecimals: 18, // WETH
  // Graduated pools pair the token with native ETH.
  poolQuote: NATIVE_CURRENCY,
  quotePriceFeed: { coingeckoId: 'ethereum', coinbasePair: 'ETH-USD' },
  keeper: {
    minQuote: getEnvBigInt('KEEPER_MIN_QUOTE_ROBINHOOD', 1_000_000_000_000_000n), // 0.001 ETH
    minGasWei: 200_000_000_000_000n, // 0.0002 ETH
  },
  externalSwapTokens: [
    { address: NATIVE_CURRENCY, symbol: 'ETH', decimals: 18 },
    { address: '0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73', symbol: 'WETH', decimals: 18 },
    { address: '0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168', symbol: 'USDG', decimals: 6 },
    { address: '0x5d3a1Ff2b6BAb83b63cd9AD0787074081a52ef34', symbol: 'USDe', decimals: 18 },
  ],
  contracts: {
    factory: getEnv(
      'ROBINHOOD_FACTORY_V2_ADDRESS',
      getEnv('ROBINHOOD_FACTORY_ADDRESS', '0xc705CD4A255c6e59446Ae649F8786d8E94b4bA64'),
    ) as `0x${string}`,
    factoryV2: getEnv(
      'ROBINHOOD_FACTORY_V2_ADDRESS',
      getEnv('ROBINHOOD_FACTORY_ADDRESS', '0xc705CD4A255c6e59446Ae649F8786d8E94b4bA64'),
    ) as `0x${string}`,
    locker: getEnv(
      'ROBINHOOD_LOCKER_ADDRESS',
      getEnv('LIQUIDITY_LOCKER_ADDRESS', '0x7A1AD6AD30B1c9e276eD80a853E8dA897fE5D63E'),
    ) as `0x${string}`,
    // Not yet deployed to Robinhood mainnet. Fill in the address once deployed.
    holderFeeDistributor: '0x0000000000000000000000000000000000000000' as `0x${string}`,
    uniswapV3Factory: getEnv(
      'ROBINHOOD_V3_FACTORY',
      getEnv('V3_FACTORY', '0x1f7d7550B1b028f7571E69A784071F0205FD2EfA'),
    ) as `0x${string}`,
    positionManager: getEnv(
      'ROBINHOOD_POSITION_MANAGER',
      getEnv('POSITION_MANAGER', '0x73991a25C818Bf1f1128dEAaB1492D45638DE0D3'),
    ) as `0x${string}`,
    swapRouter: getEnv(
      'ROBINHOOD_SWAP_ROUTER',
      getEnv('SWAP_ROUTER', '0xCaf681a66D020601342297493863E78C959E5cb2'),
    ) as `0x${string}`,
    quoterV2: getEnv(
      'ROBINHOOD_QUOTER_V2',
      getEnv('QUOTER_V2', '0x33e885eD0Ec9bF04EcfB19341582aADCb4c8A9E7'),
    ) as `0x${string}`,
    weth: getEnv(
      'ROBINHOOD_WETH_ADDRESS',
      getEnv('WETH_ADDRESS', '0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73'),
    ) as `0x${string}`,
    // v4 graduation stack (DeployRobinhoodV2, redeployed behind the Safe 2026-12-08). Tokens from the pre-v4 factory
    // 0x9f1f…0748 stay indexed from the database but cannot graduate through it.
    memeHook: getEnv(
      'ROBINHOOD_V4_HOOK',
      '0x02c618481f48159AA40C7D081B387056D0df20CC',
    ) as `0x${string}`,
    graduator: getEnv(
      'ROBINHOOD_GRADUATOR',
      '0xA7d15A5Cd49a4a9764Ef23193c54f2e9479eE377',
    ) as `0x${string}`,
    router: getEnv(
      'ROBINHOOD_V4_ROUTER',
      '0xdB96B5d3AEcC96643D2b95BeC4ebce6ab6ca54ff',
    ) as `0x${string}`,
    buyback: getEnv(
      'ROBINHOOD_V4_BUYBACK',
      '0x9b37b4B247036797A9f58b2cdC22dC9CeD0005e7',
    ) as `0x${string}`,
    limitOrders: getEnv(
      'ROBINHOOD_LIMIT_ORDERS',
      '0x64E912BfA84FB6166c2e6BdAc7720346C7837BF0',
    ) as `0x${string}`,
    // The retired testing stack's limit orders: still indexed so open orders fill or can be cancelled.
    limitOrdersPrevious: getEnvAddresses(
      'ROBINHOOD_LIMIT_ORDERS_PREVIOUS',
      '0x2f3212D06104eEbb5bA4FA934B9B55b906dC3F61',
    ),
    teamSplitterFactory: getEnv(
      'ROBINHOOD_TEAM_SPLITTER_FACTORY',
      '0xE59745F05aA40103bA8d87891b53A28FCbB3B1EB',
    ) as `0x${string}`,
    poolManagerV4: getEnv(
      'ROBINHOOD_POOL_MANAGER_V4',
      '0x8366a39CC670B4001A1121B8F6A443A643e40951',
    ) as `0x${string}`,
    positionManagerV4: '0x58daec3116aae6D93017bAAea7749052E8a04fA7' as `0x${string}`,
    permit2: '0x000000000022D473030F116dDEE9F6B43aC78BA3' as `0x${string}`,
    uniswapTradingRouter: getEnv(
      'ROBINHOOD_UNISWAP_TRADING_ROUTER',
      '0x204FAca1764B154221e35c0d20aBb3c525710498',
    ) as `0x${string}`,
    officialToken: '0xa8b876c36178e98f3142dde60c40c64fb0f8fbc9',
    officialTokenRole: 'main',
  },
  launchConfigV2: {
    supply: 1_000_000_000n * 10n ** 18n,
    curveTokenAllocation: 714_285_714n * 10n ** 18n, // 71.43% on curve (Pons 5/7 model), 28.57% (2/7) reserved for graduation pool
    virtualReserveWei: 1_680_000_000_000_000_000n, // 1.68 ETH (Pons standard)
    graduationTargetWei: getEnvBigInt(
      'ROBINHOOD_GRADUATION_TARGET_WEI',
      getEnvBigInt('GRADUATION_TARGET_WEI', 4_200_000_000_000_000_000n),
    ), // 4.2 ETH
    platformFeeBps: 100, // 1%
    snipeTaxMaxBps: 9900, // 99% decaying over 5 blocks
  },
  launchConfig: {
    supply: 1_000_000_000n * 10n ** 18n,
    poolFee: 10000, // 1%
    launchFeeWei: getEnvBigInt(
      'ROBINHOOD_LAUNCH_FEE_WEI',
      getEnvBigInt('LAUNCH_FEE_WEI', 500_000_000_000_000n),
    ), // 0.0005 ETH
    graduationThresholdWei: getEnvBigInt(
      'ROBINHOOD_GRADUATION_THRESHOLD_WEI',
      getEnvBigInt('GRADUATION_THRESHOLD_WEI', 4_200_000_000_000_000_000n),
    ), // 4.2 ETH
    antiSnipeBlocks: 2,
    maxHoldPercent: 5.0,
    maxBuyPercent: 5.5,
    protocolFeeSharePercent: 30,
    creatorFeeSharePercent: 70,
  },
};
