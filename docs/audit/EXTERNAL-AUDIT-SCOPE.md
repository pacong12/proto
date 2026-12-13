# External audit scope

This is the brief for a third-party smart contract audit of goton (GT-14). Send it with a request
for a quote. It names the contracts in scope, what they must guarantee, and what we already know.

- **Commit:** `8dba007` (`main`, release v0.24.0, 2026-12-13). Freeze this commit for the audit.
- **Language:** Solidity ^0.8.24, Foundry, `via_ir = true`, optimizer 200 runs.
- **Chains:** Robinhood Chain (4663, Arbitrum Nitro L2, native ETH), Arc (5042, native USDC with 18
  decimals in `msg.value`), Elysium (99901, native HYPE). All three use Uniswap v4.
- **Size:** about 1,630 nSLOC for priority 1, about 1,640 for priority 2. These are non-blank,
  non-comment lines, counted with `grep -cvE '^\s*(//|\*|/\*|$)'`.

## What goton does

Creators launch tokens.

- On Robinhood Chain, a token starts on a bonding curve with a 1.68 ETH virtual reserve. At
  4.20 ETH it graduates: `GotonV4Graduator` moves the liquidity into a Uniswap v4 pool and locks
  it permanently.
- On Arc and Elysium, a token launches straight into a Uniswap v4 pool through
  `GotonInPoolV4Factory`, with no bonding curve.

Every goton pool uses `GotonV4Hook`, which:

- charges a creator tax of 0 to 10%, fixed at launch;
- keeps a TWAP oracle;
- restricts which contract can initialize pools.

`GotonFeeSplitter` divides LP fees and tax among the creator, the buyback and the holders.
`GotonV4Buyback` buys the token back and burns it, guarded by the TWAP.

## Priority 1: in scope

| Contract                            | nSLOC | Role                                                                   |
| ----------------------------------- | ----: | ---------------------------------------------------------------------- |
| `src/core/GotonV4Hook.sol`          |   308 | Uniswap v4 hook: tax, TWAP, pool registration, pause (at most 3 days)  |
| `src/core/GotonV4Graduator.sol`     |   353 | Curve to v4 migration, permanent LP lock, LP fee collection and split  |
| `src/core/GotonInPoolV4Factory.sol` |   437 | Direct-to-pool launches (Arc, Elysium): single-sided liquidity, prebuy |
| `src/core/GotonV4Router.sol`        |   103 | Swaps through goton pools with slippage limits                         |
| `src/core/GotonV4Buyback.sol`       |   137 | TWAP-guarded buyback-and-burn                                          |
| `src/core/GotonFeeSplitter.sol`     |   289 | Creator, buyback and holder shares; holder dividends                   |

## Priority 2: in scope if the budget allows

| Contract                                                                     | nSLOC | Role                                              |
| ---------------------------------------------------------------------------- | ----: | ------------------------------------------------- |
| `src/chains/robinhood/LaunchpadV2Factory.sol`                                |   278 | Robinhood launches, curve fee, emergency withdraw |
| `src/core/BondingCurve.sol`                                                  |   291 | Constant-product curve, reserves, anti-snipe tax  |
| `src/core/LaunchpadToken.sol`                                                |   274 | ERC-20 with the launch-window tax                 |
| `src/core/GotonLimitOrders.sol`                                              |   274 | Escrowed limit orders filled by a keeper          |
| `src/core/VestingVault.sol`                                                  |   126 | Creator vesting of the initial buy                |
| `src/core/GotonTeamSplitter.sol`                                             |   110 | Fixed team payout split                           |
| `src/core/EmergencyPause.sol`                                                |    29 | Owner and guardian pause for factories            |
| `src/chains/arc/LaunchpadV2FactoryArc.sol`                                   |    30 | Arc parameters for the in-pool factory            |
| `src/chains/elysium/LaunchpadV2FactoryElysium.sol`                           |    26 | Elysium parameters for the in-pool factory        |
| `src/libraries/` (CurveMath, FeeMath, AntiSnipeLogic, v4/TickMath, v4/V4Lib) |   203 | Shared math                                       |

## Out of scope

- `src/legacy/`: superseded V1 and V3 contracts. Some are still deployed but receive no new
  launches.
- `src/core/BuybackBurner.sol`: not deployed by any script.
- `test/`, `script/`, and the off-chain API, indexer and frontend.
- Uniswap v4 itself, the Safe contracts, and the chains' own bridges and sequencers.

## Properties the contracts must hold

These are tested in `test/fuzz/` (invariants) and in the unit and fork tests:

1. **Graduation is one-way and complete.** A curve graduates at most once. All of its ETH and
   tokens go to the pool or the stated recipients, and the resulting LP position can never be
   withdrawn.
2. **The tax is bounded and conserved.** Hook tax never exceeds the rate fixed at launch, or the
   9,900 bps hard cap. Every unit taken is either still pending or was claimed.
3. **Fee splitter solvency.** The splitter never pays out more than it received, and it can always
   pay every creator, buyback and holder balance it owes.
4. **Limit order escrow.** Escrow always covers every open order, and nothing is stuck once an
   order closes.
5. **Vesting.** Claims never outrun the schedule, and tokens only ever leave to the beneficiary.
6. **Admin limits.** The owner (a Safe) can only:
   - change capped fees;
   - pause launches and curve buys;
   - pause hook swaps for at most 3 days, with a 3-day cooldown;
   - set recipients for future graduations.

   The owner must never be able to take user funds or graduated liquidity. The guardian can only
   pause.

7. **Pool initialization.** Only the registered launcher can initialize a pool with the hook, so
   nobody can front-run a launch's pool.

## Known issues (do not report)

- **GT-08:** on the deployed Robinhood factory, `emergencyWithdrawFromCurve(curve, recipient)`
  lets the owner choose the recipient for a curve that graduated, was never migrated, and is past
  its migration deadline. Source at the audit commit already pays only `protocolFeeRecipient`; it
  will be deployed with the next Robinhood stack.
- **The hook pause stops sells too** (GT-12). This is deliberate and documented.
- **The hook pause cooldown persists after an unpause.** `unpause()` keeps `nextPauseAt`.
- **Set-once wiring.** `GotonV4Hook.setFactory` and `GotonV4Graduator.setLauncher` can only be
  set once. Replacing a factory means a new stack.

Internal reviews so far: `docs/audit/AUDIT-2026-12.md`, `docs/audit/ELYSIUM-CHAIN-AUDIT.md` and
`docs/AUDIT-VERIFICATION.md`.

## Deployed addresses (owner: Safe `0xCdE0e8c83D44ACd96636567027637CaC065A043a`, 2-of-3)

| Contract | Robinhood Chain                              | Arc                                          | Elysium                                      |
| -------- | -------------------------------------------- | -------------------------------------------- | -------------------------------------------- |
| Factory  | `0xc705CD4A255c6e59446Ae649F8786d8E94b4bA64` | `0x73487Dc20dbD4086e3a679f98634BaA6B273C4b0` | `0xf08b4B11568d4ca962e8C71A1B28d6051b405E51` |
| Hook     | `0x02c618481f48159AA40C7D081B387056D0df20CC` | `0x02c618481f48159AA40C7D081B387056D0df20CC` | `0x0bEEbD2FF17C13943cB33a0249F7ae357786e0Cc` |

The other addresses are in `packages/shared-types/src/chains/`.

## Running the tests

```bash
cd contracts
git clone --depth 1 --branch v1.16.2 https://github.com/foundry-rs/forge-std.git lib/forge-std
forge test --no-match-path "*fork*"      # unit, fuzz and invariant tests (Foundry 1.7.1)
forge test --match-path "*fork*" --fork-url <rpc>   # fork tests against mainnet state
```

## Deliverables we ask for

- A report with each finding's severity, impact, a proof of concept (a Foundry test is
  preferred) and a recommended fix.
- A fix review of our patches.
- Permission to publish the final report in the public repository `Goton-Labs/launchpad`.
