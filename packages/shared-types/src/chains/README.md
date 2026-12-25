# Domain Chain Specifications & Resolvers

## 1. Overview

This package defines the single source of truth for supported blockchain networks in the Goton protocol.
It decouples chain-specific logic and eliminates magic chain IDs across all applications and smart contracts.

---

## 2. Supported Networks Comparison

| Dimension             | Robinhood Chain (`robinhood.ts`) | Arc Network (`arc.ts`)                          | Elysium (`elysium.ts`)                             | Ink (`ink.ts`)                                  |
| :-------------------- | :------------------------------- | :---------------------------------------------- | :------------------------------------------------- | :---------------------------------------------- |
| **Chain ID**          | `4663`                           | `5042`                                          | `99901` (testnet `99801`)                          | `57073` (Sepolia `763373`)                      |
| **Native Asset**      | Ether (ETH)                      | USD Coin (USDC)                                 | HYPE                                               | Ether (ETH)                                     |
| **Native Decimals**   | 18                               | 18 (in `msg.value`)                             | 18                                                 | 18                                              |
| **Pool Quote**        | native ETH                       | USDC ERC-20 (6 decimals)                        | native HYPE                                        | native ETH                                      |
| **Curve Supply**      | 714,285,714 tokens (71.43%)      | 100% in pool; ~765.4M sold by graduation        | 100% in pool; ~765.4M sold by graduation           | 100% in pool; ~765.4M sold by graduation        |
| **Virtual Reserve**   | 1.68 ETH                         | 2,480.74 USDC (tick 405400)                     | 30.09 HYPE (tick 173200)                           | 1.689 ETH (tick 202000)                         |
| **Graduation Target** | 4.20 ETH                         | ~8,094 USDC bought (≈ $45,079 FDV, tick 376400) | ~98.17 HYPE bought (≈ 546.7 HYPE FDV, tick 144200) | ~5.51 ETH bought (≈ 30.70 ETH FDV, tick 173000) |
| **Launch Fee**        | 0.0005 ETH                       | 0 (mandatory 4.50 USDC prebuy)                  | 0 (mandatory 0.05 HYPE prebuy)                     | 0.0005 ETH (prebuy optional)                    |
| **Launch Model**      | BondingCurve → migration         | In-pool Uniswap v4 (Argus)                      | In-pool Uniswap v4                                 | In-pool Uniswap v4 (not deployed yet)           |
| **DEX Router**        | Uniswap V3 SwapRouter            | Uniswap v4 Universal Router                     | GotonV4Router                                      | GotonV4Router                                   |

---

## 3. Registry (`registry.ts`)

`ALL_CHAINS` lists every network module. `CHAINS` is the enabled subset the apps serve (first entry =
`DEFAULT_NETWORK`); `SUPPORTED_CHAINS`, `getNetworkConfig` and all resolvers are derived from it.

`isChainEnabled` decides which networks are enabled: `ENABLED_CHAINS` (comma-separated slugs, `VITE_ENABLED_CHAINS`
in the frontoffice build) lists them explicitly; without it a network is enabled once its launch factory address is
set. Turning a chain off is a config change, and removing one means deleting its module and registry lines. To add a
chain, follow the checklist in `docs/CHAINS.md`.

---

## 4. Dynamic Resolvers (`resolver.ts`)

- `resolveTokenNetwork(token, activeChainId)`: Determines network config based on token attributes (`pairedToken`, `chain_id`), falling back to the user's active wallet network.
- `resolveNetworkByParam(param)`: Resolves network config from route parameter by chain ID, `slug`, name, native symbol or `aliases` (`?chain=4663`, `?chain=arc`, `?network=robinhood`).
