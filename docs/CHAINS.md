# Multi-Chain Architectural Specification

## Overview

The Goton protocol is designed from the ground up for multi-chain scalability.
Rather than hardcoding conditional branches (`if (chainId === 5042)`), the codebase uses dedicated chain modules across all architectural layers.

---

## 1. Comparative Matrix

| Feature                     | Robinhood Chain                              | Arc Network                                  |
| :-------------------------- | :------------------------------------------- | :------------------------------------------- |
| **Chain ID**                | `4663`                                       | `5042`                                       |
| **Network Type**            | Arbitrum Nitro L2                            | Circle Stablecoin L1                         |
| **Native Gas Currency**     | ETH (18 decimals)                            | USDC (18 decimals in `msg.value`)            |
| **Token Total Supply**      | 1,000,000,000                                | 1,000,000,000                                |
| **Curve Token Allocation**  | 714,285,714 (71.43%)                         | 100% in v4 pool (~765.4M sold by graduation) |
| **DEX Pool Allocation**     | 285,714,286 (28.57%)                         | 100% from launch (single-sided)              |
| **Initial Virtual Reserve** | 1.68 ETH                                     | 2,480.74 USDC (tick 405400)                  |
| **Graduation Target**       | 4.20 ETH                                     | ≈ $45,079 market cap (tick 376400)           |
| **Launch Fee**              | 0.0005 ETH                                   | 0 (mandatory 4.50 USDC prebuy)               |
| **Graduation DEX Model**    | BondingCurve → trustless Uniswap V4 pool     | In-pool Uniswap V4, no migration (Argus)     |
| **Fee Recipient / Owner**   | `0x555C0456641d5ff4Fb47E24D6472b4a16aC1b0c2` | `0x555C0456641d5ff4Fb47E24D6472b4a16aC1b0c2` |

---

## 2. Cross-Package File Organization

| Architectural Layer        | Robinhood Chain Module                           | Arc Network Module                         |
| :------------------------- | :----------------------------------------------- | :----------------------------------------- |
| **Smart Contracts**        | `contracts/src/chains/robinhood/`                | `contracts/src/chains/arc/`                |
| **Contract Documentation** | `contracts/src/chains/robinhood/README.md`       | `contracts/src/chains/arc/README.md`       |
| **Deployment Scripts**     | `contracts/script/robinhood/`                    | `contracts/script/arc/`                    |
| **Test Suites**            | `contracts/test/robinhood/`                      | `contracts/test/arc/`                      |
| **Domain Definitions**     | `packages/shared-types/src/chains/robinhood.ts`  | `packages/shared-types/src/chains/arc.ts`  |
| **Math SDK**               | `packages/math-sdk/src/chains/robinhood.ts`      | `packages/math-sdk/src/chains/arc.ts`      |
| **Contract ABIs**          | `packages/contracts-abi/src/chains/robinhood.ts` | `packages/contracts-abi/src/chains/arc.ts` |
| **Frontend Adapter**       | `apps/frontoffice/src/chains/bonding-curve/`     | `apps/frontoffice/src/chains/v4-in-pool/`  |

The apps hold no per-chain code. The API's `ChainRegistry` (`apps/api/src/modules/chains/`) builds one
`ChainService` (RPC client, quote price) and one event poller per entry in `CHAINS`; keepers, analytics and
token lookups iterate it. The frontend picks a chain's adapter by its launch model (`getLaunchModel`), and
builds its viem clients, AppKit networks and wallet chain metadata from `CHAINS`. Behaviour that differs
between chains is read from the config, never from a chain ID:

| Difference                   | Source                                                          |
| :--------------------------- | :-------------------------------------------------------------- |
| Launch flow, UI copy         | `getLaunchModel(chainId)` (`bonding-curve` / `v4-in-pool`)      |
| Quote USD price              | `stableQuoteUsd(net)` (stablecoin quote = $1), else ETH price   |
| Native wei per quote unit    | `nativeWeiPerQuoteUnit(net)` (`quoteTokenDecimals`)             |
| Keeper thresholds            | `net.keeper` (`KEEPER_MIN_QUOTE_<SLUG>` overrides `minQuote`)   |
| Indexer lag, backfill limits | `blockTimeMs`, `maxLogBlockRange`, `backfillRequestIntervalMs`  |
| Viem / wallet chain          | `toViemChain(net)`, `rpcUrlsFor(net)`, `blockExplorerName`      |
| Browser RPC fallback         | `net.rpcProxyPath`, served by `worker.ts` `RPC_PROXY_UPSTREAMS` |

Robinhood's public RPC hostname is blocked by several Indonesian ISPs, so the web app retries reads through
`/rpc/robinhood` on its own origin. The worker forwards read methods only, from the site's own pages only.
Wallets still send transactions through their own RPC.

Chain-agnostic contracts used by every chain live in `contracts/src/core/`: `LaunchpadToken`, `BondingCurve`,
`GotonV4Hook` (singleton v4 hook with TWAP oracle), `GotonFeeSplitter` (per-token fees and streamed dividends),
`GotonV4Graduator` (trustless curve → v4 graduation), `GotonInPoolV4Factory` (in-pool v4 launch logic; the
Arc, Elysium and Ink factories only set their quote currency and launch defaults), `GotonV4Router` (swaps), `GotonV4Buyback` (TWAP-guarded
buyback-and-burn), `VestingVault`, plus `src/libraries/`
(incl. `v4/TickMath`, `v4/V4Lib`) and `src/interfaces/`. Elysium (Kinetiq, chain 99901) has its contracts in `contracts/src/chains/elysium/`,
`contracts/script/elysium/` and `contracts/test/elysium/`: the Arc in-pool v4 model quoted in native HYPE
(opening tick 173200 ≈ 30.09 HYPE FDV, bond tick 144200 ≈ 546.7 HYPE FDV, 0.05 HYPE minimum prebuy). It is
registered in `ALL_CHAINS` and stays disabled until `ELYSIUM_V4_FACTORY_ADDRESS` is set (see below). Ink (Kraken,
chain 57073) uses the same model quoted in native ETH, with contracts in `contracts/src/chains/ink/`,
`contracts/script/ink/` and `contracts/test/ink/` (opening tick 202000 ≈ 1.689 ETH FDV, the Robinhood Chain curve's
opening; bond tick 173000 ≈ 30.70 ETH FDV; a 0.0005 ETH launch fee instead of a mandatory prebuy). Its mainnet contracts are deployed and default in `packages/shared-types/src/chains/ink.ts` (owned by the team Safe; limit orders and the team splitter factory are not on Ink yet). Superseded contracts (V1 factory, V3 `LiquidityLocker` / `BuybackBurner` path,
`HolderFeeDistributor`, `ProtoLiquidityLockerV4`, `ProtoMemeHook`) live in `contracts/src/legacy/`.

### Adding a New Chain

Use the chain slug (lowercase, e.g. `base`) consistently for every folder and file name.

1. **Contracts** — reuse `src/core/` (hook, splitter, router, and the graduator for bonding-curve chains); only the
   factory / chain-specific pieces go in `contracts/src/chains/<slug>/`. Mine the hook address with
   `script/lib/HookMiner.sol`. Add `script/<slug>/Deploy<Name>.s.sol`, `test/<slug>/`, a `README.md`, and an `[etherscan]` entry in
   `contracts/foundry.toml`.
2. **ABIs** — add the new contracts to `packages/contracts-abi/scripts/export-foundry-abis.ts`, run `bun run export-abis`,
   create `packages/contracts-abi/src/chains/<slug>.ts` exporting a `ChainAbis`, and append it to `CHAIN_ABIS` in
   `src/chains/registry.ts`.
3. **Math** — create `packages/math-sdk/src/chains/<slug>.ts` exporting a `ChainMathConfig` and append it to
   `CHAIN_MATH_CONFIGS` in `src/chains/registry.ts`.
4. **Network** — create `packages/shared-types/src/chains/<slug>.ts` exporting `<SLUG>_CHAIN_ID` and a `NetworkConfig`
   (with `slug`, env-overridable addresses, and `knownAddresses` for legacy deployments), then append it to `CHAINS`
   and `SupportedChainId` in `src/chains/registry.ts`.
5. **Verify** — `packages/shared-types/test/chain-registry.spec.ts` fails if the chain is missing from any registry or
   its math parameters disagree with its `NetworkConfig`.
6. **Apps** — nothing to add for a chain that uses an existing launch model: the API, the frontend and the
   scripts (`smoke.ts`, `backfill-tokens.ts`) pick it up from `CHAINS`. A new launch model needs its adapter in
   `apps/frontoffice/src/chains/<model>/`, registered in `ADAPTER_FOR_MODEL` (`src/chains/index.ts`). Add
   `public/chains/<slug>.svg` for the icon.

### Enabling and Disabling a Chain

`packages/shared-types/src/chains/registry.ts` keeps every chain module in `ALL_CHAINS` and serves the enabled
subset as `CHAINS`. `ENABLED_CHAINS` (and `VITE_ENABLED_CHAINS` for the frontoffice build), a comma-separated list of
slugs, enables chains explicitly; without it a chain is enabled once its launch factory address is configured. Use
`pause()` on a chain's factory to stop new launches on-chain.

Resolvers (`resolveTokenNetwork`, `resolveNetworkByParam`, `getFactoryV2Abi`, `getChainMathConfig`) iterate the
registries, so they pick up the new chain without code changes.

---

## 3. Sovereign Protocol vs Third-Party Infrastructure

Goton adopts **Sovereign Infrastructure (Opsi 2)**:

- Robinhood Chain graduates into Uniswap V4 using Goton's sovereign `ProtoLiquidityLockerV4` (`0x7A1A...`) and `ProtoMemeHook` (`0x6347...`) with `LaunchpadV2Factory` (`0x9f1f...`).
- Arc Network launches directly into Uniswap V4 (Argus portal model): the factory-owned launch position is locked forever, `ProtoMemeHookArc` charges fixed USDC taxes and tracks in-place graduation, and per-token `ArcFeeSplitter`s pay holders in USDC. Goton does not use Uniswap V3 on Arc.
- Protocol fees, locker fees, and trading incentives flow directly to Goton (`0x555C0456641d5ff4Fb47E24D6472b4a16aC1b0c2`) and token creators without dependency on third-party multisigs (e.g. Pons Multisig `0x263ed...`).
