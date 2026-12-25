import { ROBINHOOD_NETWORK, ROBINHOOD_CHAIN_ID } from './robinhood';
import { ARC_NETWORK, ARC_CHAIN_ID } from './arc';
import { ELYSIUM_NETWORK, ELYSIUM_CHAIN_ID } from './elysium';
import { INK_NETWORK, INK_CHAIN_ID } from './ink';
import { getEnv } from './env';
import { isDeployed, type NetworkConfig } from './types';

/**
 * Every network Goton has a module for, enabled or not. The first entry is the default network.
 * To add a chain: create `./<slug>.ts` exporting a `NetworkConfig`, then append it here
 * (see README.md in this folder for the full cross-package checklist).
 */
export const ALL_CHAINS: readonly NetworkConfig[] = [
  ROBINHOOD_NETWORK,
  ARC_NETWORK,
  ELYSIUM_NETWORK,
  INK_NETWORK,
];

/**
 * Whether the apps serve a network. `ENABLED_CHAINS` (comma-separated slugs, e.g.
 * `robinhood,arc`) lists them explicitly; without it, a network is enabled once its launch
 * factory is deployed, so a chain whose contracts are not configured never reaches users.
 */
export function isChainEnabled(
  net: NetworkConfig,
  enabledList = getEnv('ENABLED_CHAINS', ''),
): boolean {
  const slugs = enabledList
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (slugs.length > 0) return slugs.includes(net.slug);
  return isDeployed(net.contracts.factoryV2 ?? net.contracts.factory);
}

const enabled = ALL_CHAINS.filter((net) => isChainEnabled(net));

/** Networks the apps serve (see `isChainEnabled`); never empty, falling back to the default network. */
export const CHAINS: readonly NetworkConfig[] = enabled.length > 0 ? enabled : [ALL_CHAINS[0]];

/**
 * The networks' short names as one phrase for running copy: "Robinhood Chain", "Robinhood Chain &
 * Arc", "Robinhood Chain, Arc & Elysium". Defaults to the enabled networks.
 */
export function networksLabel(nets: readonly NetworkConfig[] = CHAINS): string {
  const names = nets.map((net) => net.shortName ?? net.name);
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`;
}

export type SupportedChainId =
  | typeof ROBINHOOD_CHAIN_ID
  | typeof ARC_CHAIN_ID
  | typeof ELYSIUM_CHAIN_ID
  | typeof INK_CHAIN_ID
  | (number & {});

export const SUPPORTED_CHAINS: Record<number, NetworkConfig> = Object.fromEntries(
  CHAINS.map((net) => [net.chainId, net]),
);

export const DEFAULT_NETWORK: NetworkConfig = CHAINS[0];

export function getNetworkConfig(chainId?: number): NetworkConfig {
  if (chainId && SUPPORTED_CHAINS[chainId]) {
    return SUPPORTED_CHAINS[chainId];
  }
  return DEFAULT_NETWORK;
}
