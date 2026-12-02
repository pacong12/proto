import type { NetworkConfig } from './types';

const USD_STABLECOINS = new Set(['USDC', 'USDT', 'USDG', 'DAI']);

/** Stand-in ETH price for estimates while no live price is known. */
export const FALLBACK_ETH_PRICE_USD = 2500;

/** Whether a currency symbol is a USD stablecoin (priced at $1, shown with cents). */
export function isStableSymbol(symbol: string): boolean {
  return USD_STABLECOINS.has(symbol.toUpperCase());
}

/** The USD price of a network's quote currency when it is a stablecoin; null when it floats. */
export function stableQuoteUsd(cfg: NetworkConfig): number | null {
  return isStableSymbol(cfg.nativeCurrency.symbol) ? 1 : null;
}

const STABLE_BUY_PRESETS = ['10', '50', '100', '500'] as const;
const ETH_BUY_PRESETS = ['0.01', '0.05', '0.1', '0.5'] as const;

/** Icon of a network's quote currency (served from the frontoffice's public folder). */
export function quoteIconOf(cfg: NetworkConfig): string {
  if (cfg.quoteIcon) return cfg.quoteIcon;
  return isStableSymbol(cfg.nativeCurrency.symbol) ? '/tokens/usdc.svg' : '/tokens/eth.svg';
}

/** Quick-buy amounts in a network's quote currency, smallest first. */
export function buyPresetsOf(cfg: NetworkConfig): readonly string[] {
  if (cfg.buyPresets?.length) return cfg.buyPresets;
  return isStableSymbol(cfg.nativeCurrency.symbol) ? STABLE_BUY_PRESETS : ETH_BUY_PRESETS;
}

/** Native wei per smallest unit of the quote token (10^12 for 18-decimal native USDC on Arc). */
export function nativeWeiPerQuoteUnit(cfg: NetworkConfig): bigint {
  return 10n ** BigInt(cfg.nativeCurrency.decimals - cfg.quoteTokenDecimals);
}

/** Quote currency of a network's Goton v4 pools (NATIVE_CURRENCY for the native gas token). */
export function poolQuoteOf(cfg: NetworkConfig): `0x${string}` {
  return cfg.poolQuote ?? cfg.contracts.weth;
}

/**
 * Whether `token` is currency0 of its Goton v4 pool on `cfg`. Compared with the pool's real quote,
 * not the wrapped token: a native quote is `address(0)`, so the token is then always currency1.
 */
export function isTokenCurrency0(token: `0x${string}`, cfg: NetworkConfig): boolean {
  return BigInt(token) < BigInt(poolQuoteOf(cfg));
}
