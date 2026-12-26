/**
 * Sentinel for a contract that has not yet been deployed on a given network.
 * Code that reads a contract address must check for this value and skip the call.
 * Never substitute a mainnet address for a missing deployment.
 */
export const UNDEPLOYED = '0x0000000000000000000000000000000000000000' as const;

/** Currency address of a chain's native gas token in Uniswap v4 pool keys. */
export const NATIVE_CURRENCY = '0x0000000000000000000000000000000000000000' as const;

/** Whether an address is set: present and not UNDEPLOYED (address(0)). */
export function isDeployed(address?: string | null): address is `0x${string}` {
  return Boolean(address) && address!.toLowerCase() !== UNDEPLOYED;
}

/** A token listed in the external swap's token picker. */
export interface ExternalSwapToken {
  address: `0x${string}`;
  symbol: string;
  decimals: number;
  /**
   * The ERC-20 face of the chain's gas token (USDC on Arc): Uniswap's router takes it as native
   * value, scaled from `decimals` to the native currency's decimals, and needs no approval.
   */
  paidAsNative?: boolean;
}

export interface NetworkConfig {
  chainId: number;
  /** Stable lowercase identifier used in routes, env prefixes and folder names (e.g. 'arc'). */
  slug: string;
  /** Extra route/query aliases resolved by `resolveNetworkByParam` besides slug, name, chainId and native symbol. */
  aliases?: readonly string[];
  /** Additional curve/pool addresses (legacy deployments) that identify a token as belonging to this chain. */
  knownAddresses?: readonly `0x${string}`[];
  name: string;
  /** Name in running copy ("on Robinhood Chain, Arc & Elysium"). Defaults to `name`. */
  shortName?: string;
  icon?: string;
  nativeCurrency: {
    name: string;
    symbol: string;
    decimals: number;
  };
  rpcUrl: string;
  rpcUrls?: string[];
  /**
   * Same-origin path the web app's edge worker proxies to this chain's RPC (worker.ts
   * RPC_PROXY_UPSTREAMS). The browser falls back to it when the direct RPC fails, e.g. where an ISP
   * blocks the RPC hostname. Read methods only; the server side never uses it.
   */
  rpcProxyPath?: string;
  /** Average block time; turns durations into block counts (indexer lag, backfill windows). */
  blockTimeMs: number;
  /** Widest eth_getLogs block span every RPC in `rpcUrls` accepts; history backfills stay within it. */
  maxLogBlockRange?: number;
  /** Pause between the requests of a history backfill, for RPCs that rate-limit eth_getLogs. */
  backfillRequestIntervalMs?: number;
  /**
   * How often the indexer reads new blocks: `active` while trades keep coming, `idle` after a
   * quiet cycle. Shorter shows trades sooner and costs more eth_getLogs calls per minute.
   */
  indexerPollMs: { active: number; idle: number };
  blockExplorer: string;
  /** Display name of `blockExplorer` (wallet chain metadata). */
  blockExplorerName: string;
  /** Decimals of the launch pools' quote currency (6 for USDC on Arc, 18 for a native quote). */
  quoteTokenDecimals: number;
  /**
   * Quote currency of Goton's v4 pools: `NATIVE_CURRENCY` for the native gas token (Robinhood ETH,
   * Elysium HYPE), else an ERC-20. Defaults to `contracts.weth` (Arc USDC).
   */
  poolQuote?: `0x${string}`;
  /** Icon of the quote currency. Defaults to the USDC icon for a stablecoin quote, else ETH. */
  quoteIcon?: string;
  /**
   * Quick-buy amounts in the quote currency, smallest first. Defaults to 10-500 for a stablecoin
   * quote and 0.01-0.5 for ETH; set it when the quote is worth much less than ETH (HYPE).
   */
  buyPresets?: readonly string[];
  /** Live USD price source of a floating quote currency (unused for stablecoin quotes). */
  quotePriceFeed?: {
    /** CoinGecko `simple/price` id, e.g. 'ethereum'. */
    coingeckoId: string;
    /** Coinbase spot pair, e.g. 'ETH-USD', used when CoinGecko fails. */
    coinbasePair: string;
  };
  keeper: {
    /** Smallest accrued amount, in quote-token units, worth a keeper transaction. */
    minQuote: bigint;
    /** Native balance under which the keeper wallet needs a top-up. */
    minGasWei: bigint;
  };
  contracts: {
    factory: `0x${string}`;
    factoryV2?: `0x${string}`;
    locker: `0x${string}`;
    /** Optional: HolderFeeDistributor contract. Absent on chains that do not use holder fee sharing. */
    holderFeeDistributor?: `0x${string}`;
    /** Uniswap V3 periphery — only on chains that route through V3 (absent on Arc). */
    uniswapV3Factory?: `0x${string}`;
    positionManager?: `0x${string}`;
    swapRouter?: `0x${string}`;
    quoterV2?: `0x${string}`;
    /** Wrapped native / quote currency of launch pools (USDC ERC-20 on Arc). */
    weth: `0x${string}`;
    /** GotonV4Hook (singleton per chain). */
    memeHook?: `0x${string}`;
    /** GotonV4Graduator — moves graduated bonding curves into their v4 pool (bonding-curve chains). */
    graduator?: `0x${string}`;
    /** GotonV4Router — exact-input v4 swaps (native value for buys, exact approvals for sells). */
    router?: `0x${string}`;
    /** GotonV4Buyback — TWAP-guarded buyback-and-burn of each token's burn share. */
    buyback?: `0x${string}`;
    /**
     * Tokens launched by an earlier in-pool stack on this chain, by lower-case address. Their pools
     * keep that stack's hook (part of the pool key) and its buyback; everything else is shared.
     */
    legacyV4Tokens?: Readonly<
      Record<string, { readonly memeHook: `0x${string}`; readonly buyback: `0x${string}` }>
    >;
    /** GotonLimitOrders — escrowed limit, take-profit and stop-loss orders. */
    limitOrders?: `0x${string}`;
    /**
     * Earlier GotonLimitOrders deployments, oldest first, that may still hold open orders: indexed,
     * filled by the keeper and cancellable, but no new orders go there.
     */
    limitOrdersPrevious?: `0x${string}`[];
    /** GotonTeamSplitterFactory: fixed team payouts for a creator's tax and fees. */
    teamSplitterFactory?: `0x${string}`;
    poolManagerV4?: `0x${string}`;
    positionManagerV4?: `0x${string}`;
    universalRouter?: `0x${string}`;
    /**
     * Uniswap Universal Router 2.1.2, the router the Uniswap Trading API builds swaps for. The
     * external swap only sends transactions to this address.
     */
    uniswapTradingRouter?: `0x${string}`;
    /** The $GOTON token on this network, launched by the goton team. */
    officialToken?: `0x${string}`;
    /**
     * 'main' for the one canonical $GOTON (listings such as CoinGecko track only this one);
     * 'community' for the separate team-launched GOTON on other chains.
     */
    officialTokenRole?: 'main' | 'community';
    permit2?: `0x${string}`;
    canonicalUsdc?: `0x${string}`;
  };
  /**
   * Tokens offered by the external swap (routed by the Uniswap Trading API), native first.
   * NATIVE_CURRENCY stands for the gas token. Absent: the chain has no external swap.
   */
  externalSwapTokens?: readonly ExternalSwapToken[];
  launchConfig: {
    supply: bigint;
    poolFee: number;
    launchFeeWei: bigint;
    graduationThresholdWei: bigint;
    antiSnipeBlocks: number;
    maxHoldPercent: number;
    maxBuyPercent: number;
    protocolFeeSharePercent: number;
    creatorFeeSharePercent: number;
  };
  launchConfigV2?: {
    supply: bigint;
    curveTokenAllocation: bigint;
    virtualReserveWei?: bigint;
    graduationTargetWei: bigint;
    platformFeeBps: number;
    snipeTaxMaxBps: number;
    minPrebuyWei?: bigint;
  };
}

export interface TokenAddressPair {
  pairedToken?: string;
  poolAddress?: string;
  curveAddress?: string;
  version?: string;
  chainId?: number;
}
