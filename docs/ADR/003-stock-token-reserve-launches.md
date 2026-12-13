# Architecture Decision Record: Stock Token Reserve Launches on Robinhood Chain

## Status

Accepted for build (2026-12-13 ET). `GotonStockV4Factory` is written and fork-tested against the
real NVDA Stock Token; nothing is deployed. The owner chose an internal audit instead of an external
one ([internal audit](../audit/STOCK-FACTORY-INTERNAL-AUDIT.md)). Mainnet deployment still waits on
the legal opinion (Open questions 1) and on the owner's go-ahead.

## Context

### What the market does

On Robinhood Chain (4663), several launchpads let a creator price a new token against a Robinhood
Stock Token instead of ETH. Figures below come from secondary sources read 2026-12-13 and are not
verified against primary data.

| Launchpad | Reserve or pair assets                                                   | Notes                                                                                                                                              |
| --------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pons V2   | ETH, USDG, cbBTC, or a Pons-approved Stock Token or ETF (NVDA, SPY, ...) | Bonding curve reserve becomes one side of a locked v4 pool (meme/NVDA). Over a third of launches in its first month used a Stock Token. Unaudited. |
| Long.xyz  | Stock Tokens chosen by the creator                                       | AI/NVDA was at one point the chain's largest single volume source.                                                                                 |
| Bankr     | 90+ stock and ETF tokens                                                 |                                                                                                                                                    |
| Flap      | Stock Token pair, same stock as a holder dividend asset                  |                                                                                                                                                    |

Stock-paired memes are reported at about 25% of Stock Token trading volume on the chain. The same
sources report launchpad fees falling sharply after September, so the trend is past its peak.

### What a Stock Token is (Robinhood docs and on-chain, read 2026-12-13)

- Tokenised debt securities issued by Robinhood Assets (Jersey) Limited: economic exposure to a
  share, no shareholder rights. Not offered to U.S. persons; restricted in Canada, the UK and
  Switzerland, prohibited for residents of several sanctioned countries.
- ERC-20, 18 decimals, 212 active on 2026-12-12 (`api.robinhood.com/rhj/assets`).
- Dividends and splits use an ERC-8056 multiplier (`uiMultiplier()`): `balanceOf` and
  `totalSupply` never change; one token comes to represent more than one share. Not rebasing.
- Trading is "typically paused" while a corporate action is processed; the price oracle has an
  advisory `oraclePaused()` flag.
- **On-chain check of NVDA (`0xd0601CE1…9EEC`)**: an ERC-1967 **beacon proxy**; beacon and
  `ACCESS_CONTROLLED_REGISTRY` are both `0xe10b6f6b…1b00`, so the issuer can upgrade every Stock
  Token at once. The implementation `Stock` (`0xb35490d6…5ae2`, Sourcify exact match) has
  AccessControl roles and:
  - `pause()` / `unpause()` (error `IsPaused`): stops all transfers;
  - a blocklist through the registry (error `Blocked(address)`);
  - `adminBurn(address from, uint256 amount)`: the issuer can burn tokens **from any holder**;
  - `mint`, `burn`, `setMetadata`, `updateMultiplier`, `pauseOracle`;
  - `terms()` returns `https://robinhood.com/stocktoken/rhj`.
    None of these are described in the developer docs.
- Robinhood's docs invite DeFi integrations and disclaim any endorsement of the protocols.

### Stock tokens on goton's other chains (checked 2026-12-13)

| Chain           | Live stock or ETF tokens      | Notes                                                                                                                                                                                                                                                                                                          |
| --------------- | ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Robinhood Chain | 212 Robinhood Stock Tokens    | Ondo Stocks reported as announced for Robinhood Chain, not confirmed.                                                                                                                                                                                                                                          |
| Arc             | None with a published address | Dinari's docs list Arc Mainnet (`eip155:5042`) as a dShares chain, but no dShare address is published and no live token was found. USYC (a fund token, institutions only, allowlisted) is the only tokenised security on Arc's contract page. DTCC tokenisation on Arc is planned for the second half of 2027. |
| Elysium         | None found                    | Elysium docs describe a token path to HyperCore and HIP-3 perps, no stock tokens. Dinari, xStocks and Ondo are reported on HyperEVM, not on Elysium. The Elysium token list could not be read (HTTP 429).                                                                                                      |

So the design below is Robinhood Chain only.

### Uniswap

- Uniswap v4 holds a reported ~73% of DEX liquidity tied to Stock Tokens on Robinhood Chain.
- Uniswap's hook list already carries stock-pair launch hooks from independent teams on Robinhood
  Chain (for example `UnihoodStockHook`: 0-5% swap fee split creator/bid wall/treasury, factory-only
  liquidity until a graduation tick; `SentryStockFeeHookV4`: decaying fee on the stock leg).
- goton's Trading API key already quotes Stock Tokens (2026-12-12 test: TSLA, NVDA, AAPL, SPY).
- Uniswap's own launchpad (Pools) is memecoins only; no official Uniswap Labs guidance on Stock
  Tokens was found.

### What goton has today

- Robinhood Chain: `LaunchpadV2Factory` + `BondingCurve`, native ETH only (1.68 ETH virtual
  reserve, 4.20 ETH graduation), then `GotonV4Graduator` into a locked v4 pool with `GotonV4Hook`.
- Arc and Elysium: `GotonInPoolV4Factory`, which already takes one immutable `quoteAsset` (an
  ERC-20 such as Arc USDC, or the native token) with per-chain `ChainParams` (opening tick, bond
  tick, minimum prebuy, launch fee cap).
- No geo restriction anywhere in goton.

## Decision (proposed)

### Shape: in-pool launches on Robinhood Chain, one factory with approved quote assets

Do not touch the ETH bonding curve. One new contract, `GotonStockV4Factory`
(`contracts/src/chains/robinhood/`), with its own `GotonV4Hook`. Each launch picks a quote asset from a
list the owner (the Safe) approves, with ticks and a minimum prebuy per asset, and opens a locked
token/STOCK v4 pool exactly as on Arc. This is how Pons V2 works: one factory and one meme hook, a
`pairToken` per launch, per-asset economics set by the owner (about 35 Stock Tokens and ETFs).

Why this shape:

- It keeps the Arc launch path (`GotonInPoolV4Factory` logic, `GotonV4Hook`, fee splitter, vesting)
  instead of rewriting `BondingCurve` for ERC-20 reserves. `GotonInPoolV4Factory` itself is not
  changed, so Arc and Elysium are unaffected.
- `GotonV4Hook` already stores the quote per pool, so one hook serves every asset. A factory per
  asset would also need a hook per asset, because `setFactory` can be called only once.
- A live pool's quote and ticks never change: each launch stores its quote and opening tick.
- Blast radius stays per asset where it matters: the Safe disables one asset for new launches
  (`setQuote(..., false, ...)`) without touching the others, and a paused Stock Token stops only its
  own pools.

Rejected alternatives:

- **ERC-20 reserve inside `BondingCurve`**: every curve path (buy, sell, migrate, emergency
  withdraw) becomes token-dependent; largest change, largest audit surface.
- **One factory per asset** (the first draft of this ADR): five factories and five hooks to deploy,
  wire and monitor for the first five assets, with no safety gain over per-asset disable.

### Approved list

Start with five liquid tokens with deep Uniswap liquidity (candidates: NVDA, TSLA, AAPL, SPY, QQQ),
each verified against Robinhood's canonical address list. Adding one is a `setQuote` call by the
Safe; the address always comes from that list, never from a user.

### Parameters per asset

`ChainParams` are set in quote units, so they differ per asset (one NVDA is not one TSLA):

- `initialTick` and `bondTick` chosen so the opening FDV and graduation FDV match the Arc profile
  in USD at deployment time, documented per factory.
- `minPrebuy` around 5 USD worth of the asset; `maxLaunchFee` capped the same way.
- No price oracle in the contracts: ticks are fixed at deployment, so the oracle pause flag and
  staleness do not matter on-chain. The app may show USD values from the Chainlink feed, with its
  staleness and `oraclePaused()` checks.

### Risks the contracts must handle

| Risk                                              | Handling                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Issuer pauses the Stock Token                     | Swaps and launches in that pool revert until unpaused. Liquidity stays locked, nothing is lost. Documented to users.                                                                                                                                                                                                                     |
| Issuer blocklists or `adminBurn`s the PoolManager | The v4 PoolManager is a singleton holding every pool's Stock Tokens. A block freezes all v4 Stock Token pools on the chain; an `adminBurn` from it would leave pools insolvent. goton cannot prevent either. "Liquidity locked forever" must be qualified for these pools: locked against goton and the creator, not against the issuer. |
| Issuer upgrades the implementation (beacon)       | Cannot be prevented. The factory checks `quoteAsset` behaviour (no fee on transfer) at launch; the app watches the beacon's `Upgraded` event and the Safe pauses that factory if behaviour changes.                                                                                                                                      |
| Multiplier step (dividend, split)                 | Raw balances unchanged, so pool math is unaffected. The token's share value moves; the app shows prices from raw pool reserves, not from shares.                                                                                                                                                                                         |
| Fee-on-transfer or blocklist added by upgrade     | Launch-time balance-delta checks in the factory; hook tax paid in the quote asset already uses actual amounts received. To verify in tests.                                                                                                                                                                                              |
| Wrong token with a matching ticker                | Addresses hard-coded per factory from Robinhood's canonical list; no user-supplied quote asset.                                                                                                                                                                                                                                          |

### Legal and product guardrails (app and API, not contracts)

- Geo restriction for Stock Token launches and trades: block U.S., Canada, UK, Switzerland and the
  sanctioned list in the front end and API, as Robinhood does for the tokens themselves.
- Clear labels: "priced in NVDA Stock Token", and a note that the meme is not backed by, redeemable
  for, or a claim on the stock.
- No Robinhood or company logos; tickers as text. No claim of partnership.
- ETH launches stay the default; Stock Token launches are an explicit choice on the create page.

## Out of scope

- Arc and Elysium (no Robinhood Stock Tokens there).
- Holder dividends paid in the Stock Token (Flap-style).
- Using Stock Tokens as quote for limit orders or buyback before the core launch path ships.

## Testing

- Fork tests on Robinhood Chain against the real NVDA proxy: launch, buy, sell, graduation tick,
  tax flush, with `paused()` toggled through a mocked beacon implementation.
- Fee-on-transfer and blocklisting quote mocks to prove the balance-delta checks.
- Tick derivation script per asset, checked against the documented USD targets.

## Audit

Internal audit, by the owner's decision of 2026-12-13:
[STOCK-FACTORY-INTERNAL-AUDIT.md](../audit/STOCK-FACTORY-INTERNAL-AUDIT.md). It found that
`GotonInPoolV4Factory.collectFees` reads the current `initialTick` (SF-01); the new factory stores the
tick per launch, and the Safe must not change `initialTick` on Arc or Elysium while launches exist.

## Consequences

- goton can offer the launch type that drives a large share of Robinhood Chain launch volume, on
  locked liquidity and an existing hook, which competitors (Pons V2) do without an audit.
- New dependency on an upgradeable, pausable third-party token per factory.
- Front-end and API need geo restriction for the first time; that work also helps elsewhere.
- More factories to monitor and list in docs and indexers (DefiLlama, GeckoTerminal, Bitquery).

## Open questions

1. Legal: does offering a meme priced in a Stock Token, to non-restricted users with geo
   restriction, raise securities issues for goton? Needs a written opinion before code ships.
2. The implementation has pause, blocklist and `adminBurn` (see Context). Under what conditions
   does the issuer use them (the terms at `robinhood.com/stocktoken/rhj` and the base prospectus),
   and is the v4 PoolManager ever at risk? Read before the design is final.
3. Which five assets first, and the USD targets for opening and graduation FDV.
4. Should graduation on these pools follow the Arc bond tick, or a lower target given thinner
   Stock Token liquidity?
