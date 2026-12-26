# Ecosystem & Listings

goton is an independent project. It runs on public, permissionless networks and uses public infrastructure; none of the services below is a partner, sponsor or endorser of goton, and goton is not affiliated with Robinhood, Circle, Kinetiq or Uniswap Labs. A listing or a mention by a third party is not an endorsement, and nothing here is investment advice.

This page lists where goton and its contracts can be checked outside goton.fun.

## Networks

| Network         | Chain ID | What runs there                                                                     |
| --------------- | -------- | ----------------------------------------------------------------------------------- |
| Robinhood Chain | 4663     | Bonding-curve launches that graduate into a locked Uniswap v4 pool, paired with ETH |
| Arc             | 5042     | Launches straight into a locked Uniswap v4 pool, paired with USDC                   |
| Elysium         | 99901    | Launches straight into a locked Uniswap v4 pool, paired with HYPE                   |
| Ink             | 57073    | Launches straight into a locked Uniswap v4 pool, paired with ETH                    |

See [Network Setup](/integration/network) to add them to a wallet.

## Uniswap v4

- Every goton token trades in a [Uniswap v4](https://docs.uniswap.org/contracts/v4/overview) pool that uses goton's own hook (GotonV4Hook) for the creator tax fixed at launch, anti-snipe protection and fee splitting. Pool liquidity is locked permanently.
- The [Swap](https://goton.fun/swap) page routes swaps of other tokens through the Uniswap Trading API; the wallet signs every transaction.

## Contract verification

- All goton contracts are verified on [Sourcify](https://sourcify.dev) (exact match) and readable on the block explorers, for example [Robinhood Chain](https://robinhoodchain.blockscout.com) and [Arc](https://explorer.arc.io). The addresses are on [Verified Smart Contracts](/integration/contracts).
- The source code is public at [Goton-Labs/launchpad](https://github.com/Goton-Labs/launchpad).

## Market data

- Pools on all three networks are tracked by GeckoTerminal; see [Market Data Elsewhere](/integration/api#market-data-elsewhere) for the links and the official $GOTON addresses.

## Token security data

- [GoPlus Security](https://gopluslabs.io) covers Robinhood Chain and Arc. A token's tax on goton is collected by the v4 hook, not by the token contract, so scanners that only read the token contract may show the buy and sell tax as empty. The tax set at launch is shown on each token's page on goton.fun.

## Directories

- [HoodL2](https://hood.link/goton), the Robinhood Chain ecosystem directory.
- [HEY Research Lab](https://heyresearch.xyz/project/goton): goton is a Verified Builder, based on public evidence that it ships.

## Developer tools

- [TypeScript SDK](/integration/sdk), published on npm as [@goton/sdk](https://www.npmjs.com/package/@goton/sdk).
- [Public API](/integration/api) and [guidance for AI agents](/integration/agents).

## Stock Tokens

Robinhood Stock Tokens on Robinhood Chain are tokenised debt securities issued by Robinhood Assets (Jersey) Limited, with their own eligibility rules; they are not offered to U.S. persons. goton does not issue, list or pair Stock Tokens, and tokens launched on goton are not Stock Tokens and carry no claim on any share.
