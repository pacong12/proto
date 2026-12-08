import { defineChain, type Address, type Chain } from 'viem';

/** How tokens launch on a chain. */
export type LaunchModel =
  /** A bonding curve that graduates into a locked Uniswap v4 pool (Robinhood Chain). */
  | 'bonding-curve'
  /** Straight into a locked Uniswap v4 pool from the first block (Arc, Elysium). */
  | 'in-pool';

export interface GotonContracts {
  /** Launch factory (LaunchpadV2Factory on curve chains, GotonInPoolV4Factory otherwise). */
  factory: Address;
  /** GotonV4Graduator: moves a finished curve into its v4 pool. Curve chains only. */
  graduator?: Address;
  /** GotonV4Hook of every Goton pool on the chain. */
  hook: Address;
  /** GotonV4Router: exact-input swaps in Goton pools. */
  router: Address;
  buyback: Address;
  limitOrders: Address;
  teamSplitterFactory: Address;
  /** Uniswap v4 PoolManager. */
  poolManager: Address;
}

export interface GotonChain {
  chainId: number;
  /** Short id used by the API (`?chain=`) and the DEX Screener adapter. */
  slug: 'robinhood' | 'arc' | 'elysium';
  name: string;
  model: LaunchModel;
  /** The native gas token, which is also what buys are paid with. */
  nativeCurrency: { name: string; symbol: string; decimals: number };
  /**
   * The pool's quote currency: `address(0)` for the native token, or an ERC-20 (Arc's canonical
   * USDC, which the chain also uses as its 18-decimal native gas token).
   */
  poolQuote: Address;
  /** Decimals of the pool quote (6 for Arc USDC, 18 otherwise). */
  quoteDecimals: number;
  /** Native wei per smallest quote unit: 10^12 on Arc, 1 elsewhere. */
  nativeScale: bigint;
  /** v4 pool parameters shared by every Goton pool. */
  poolFee: number;
  tickSpacing: number;
  rpcUrl: string;
  explorerUrl: string;
  contracts: GotonContracts;
}

const NATIVE: Address = '0x0000000000000000000000000000000000000000';
const POOL_FEE = 10_000; // 1%
const TICK_SPACING = 200;

export const robinhood: GotonChain = {
  chainId: 4663,
  slug: 'robinhood',
  name: 'Robinhood Chain',
  model: 'bonding-curve',
  nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
  poolQuote: NATIVE,
  quoteDecimals: 18,
  nativeScale: 1n,
  poolFee: POOL_FEE,
  tickSpacing: TICK_SPACING,
  rpcUrl: 'https://rpc.mainnet.chain.robinhood.com',
  explorerUrl: 'https://robinhoodchain.blockscout.com',
  contracts: {
    factory: '0xc705CD4A255c6e59446Ae649F8786d8E94b4bA64',
    graduator: '0xA7d15A5Cd49a4a9764Ef23193c54f2e9479eE377',
    hook: '0x02c618481f48159AA40C7D081B387056D0df20CC',
    router: '0xdB96B5d3AEcC96643D2b95BeC4ebce6ab6ca54ff',
    buyback: '0x9b37b4B247036797A9f58b2cdC22dC9CeD0005e7',
    limitOrders: '0x64E912BfA84FB6166c2e6BdAc7720346C7837BF0',
    teamSplitterFactory: '0xE59745F05aA40103bA8d87891b53A28FCbB3B1EB',
    poolManager: '0x8366a39CC670B4001A1121B8F6A443A643e40951',
  },
};

export const arc: GotonChain = {
  chainId: 5042,
  slug: 'arc',
  name: 'Arc Network',
  model: 'in-pool',
  nativeCurrency: { name: 'USD Coin', symbol: 'USDC', decimals: 18 },
  poolQuote: '0x3600000000000000000000000000000000000000',
  quoteDecimals: 6,
  nativeScale: 10n ** 12n,
  poolFee: POOL_FEE,
  tickSpacing: TICK_SPACING,
  rpcUrl: 'https://rpc.mainnet.arc.io',
  explorerUrl: 'https://explorer.arc.io',
  contracts: {
    factory: '0x73487Dc20dbD4086e3a679f98634BaA6B273C4b0',
    hook: '0x02c618481f48159AA40C7D081B387056D0df20CC',
    router: '0xf08b4B11568d4ca962e8C71A1B28d6051b405E51',
    buyback: '0x740E4b321e9f8ba929f56Bc7edf19e47D7C45134',
    limitOrders: '0xc88A4B7B67d8e6f68288253150A9A5F1CB071A46',
    teamSplitterFactory: '0x44BC06A5e2cF10494E3b950f88E79DBCaCb8f0dD',
    poolManager: '0x8366a39CC670B4001A1121B8F6A443A643e40951',
  },
};

export const elysium: GotonChain = {
  chainId: 99901,
  slug: 'elysium',
  name: 'Elysium',
  model: 'in-pool',
  nativeCurrency: { name: 'HYPE', symbol: 'HYPE', decimals: 18 },
  poolQuote: NATIVE,
  quoteDecimals: 18,
  nativeScale: 1n,
  poolFee: POOL_FEE,
  tickSpacing: TICK_SPACING,
  rpcUrl: 'https://rpc.elysium.kinetiq.xyz',
  explorerUrl: 'https://elysium.kinetiq.xyz/explorer',
  contracts: {
    factory: '0xf08b4B11568d4ca962e8C71A1B28d6051b405E51',
    hook: '0x0bEEbD2FF17C13943cB33a0249F7ae357786e0Cc',
    router: '0xdB96B5d3AEcC96643D2b95BeC4ebce6ab6ca54ff',
    buyback: '0x9b37b4B247036797A9f58b2cdC22dC9CeD0005e7',
    limitOrders: '0x64E912BfA84FB6166c2e6BdAc7720346C7837BF0',
    teamSplitterFactory: '0xE59745F05aA40103bA8d87891b53A28FCbB3B1EB',
    poolManager: '0xE2e105d3F7209A9DA11f83cCf3E7398a753823F1',
  },
};

/** Every chain Goton is live on. */
export const GOTON_CHAINS: readonly GotonChain[] = [robinhood, arc, elysium];

/** A Goton chain by chain id or slug; throws for a chain Goton does not support. */
export function getGotonChain(idOrSlug: number | string): GotonChain {
  const chain = GOTON_CHAINS.find(
    (c) => c.chainId === Number(idOrSlug) || c.slug === String(idOrSlug).toLowerCase(),
  );
  if (!chain) {
    const known = GOTON_CHAINS.map((c) => `${c.chainId} (${c.slug})`).join(', ');
    throw new Error(`Goton does not support chain ${String(idOrSlug)}; expected one of: ${known}`);
  }
  return chain;
}

/** A viem `Chain` for a Goton chain, for createPublicClient / createWalletClient. */
export function toViemChain(chain: GotonChain): Chain {
  return defineChain({
    id: chain.chainId,
    name: chain.name,
    nativeCurrency: chain.nativeCurrency,
    rpcUrls: { default: { http: [chain.rpcUrl] } },
    blockExplorers: { default: { name: `${chain.name} explorer`, url: chain.explorerUrl } },
  });
}
