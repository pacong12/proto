# Public API

The goton.fun app reads everything from a public, read-only JSON API at `https://goton.fun`. Integrators, bots and dashboards can use the same endpoints. Responses are wrapped as `{ "success": true, "data": …, "timestamp": … }`; errors return `success: false` with an `error.code` and `error.message`.

All addresses are hex (`0x…`, 40 characters). `chainId` is `4663` for Robinhood Chain, `5042` for Arc Network, `99901` for Elysium and `57073` for Ink. Endpoints are rate limited; responses are cached for a few seconds.

Building in TypeScript? The [TypeScript SDK](./sdk.md) wraps these endpoints and adds trading and launching.

---

## Tokens

| Endpoint                                                    | Returns                                                                           |
| :---------------------------------------------------------- | :-------------------------------------------------------------------------------- |
| `GET /api/tokens?limit=&offset=&deployer=`                  | Tokens with market data (max 100 per page)                                        |
| `GET /api/tokens/{address}`                                 | One token and its market data                                                     |
| `GET /api/tokens/{address}/ohlcv?resolution=&fillGaps=true` | Candles; `resolution` in seconds: 1, 60, 300, 900, 3600, 14400, 86400             |
| `GET /api/tokens/{address}/trades?limit=`                   | Recent trades, newest first                                                       |
| `GET /api/tokens/{address}/holders`                         | Largest holders with balance (raw units) and share of supply                      |
| `GET /api/tokens/{address}/top-traders?limit=`              | Per-wallet buys, sells, holding and profit (USD)                                  |
| `GET /api/tokens/{address}/flow?window=5m\|1h\|6h\|24h`     | Buy vs sell volume and trader counts                                              |
| `GET /api/sparklines?chainId=`                              | Per token, its price path from launch to now (about 40 points)                    |
| `GET /api/memestock?chainId=`                               | Curated launches with their signals (see [Memestock](/protocol/social#memestock)) |
| `GET /api/analytics?chainId=`                               | Protocol totals for one chain (`chainId` is required)                             |

## Orders

| Endpoint                                                       | Returns                                                                 |
| :------------------------------------------------------------- | :---------------------------------------------------------------------- |
| `GET /api/orders?owner=&token=&status=open\|filled\|cancelled` | Limit, take-profit and stop-loss orders; `owner` or `token` is required |

Each order includes its `status`, `deadline`, deposit `amount`, floors (`minOut`, `slMinOut`), the stop trigger `slPriceX36` and, once closed, `filledLeg`, `amountOut` and `closedTx`. Amounts are raw on-chain units.

## Social

| Endpoint                                               | Returns                                                     |
| :----------------------------------------------------- | :---------------------------------------------------------- |
| `GET /api/feed`                                        | Calls across all tokens                                     |
| `GET /api/users/{address or username}/follows?viewer=` | Follower and following counts, and whether `viewer` follows |
| `GET /api/users/{address or username}/followers`       | Accounts following this user                                |
| `GET /api/users/{address or username}/following`       | Accounts this user follows                                  |

Posting calls, likes and follows needs a wallet-signed session and is meant for the app, not for integrators.

## DEX Screener Adapter

Goton implements the [DEX Screener Adapter](https://dexscreener.notion.site/DEX-Screener-Adapter-Specs-cc1223cdf6e74a7799599106b65dcd0e) (v1.1, `dexKey: goton`), one adapter per chain: `https://goton.fun/dex/robinhood` and `https://goton.fun/dex/arc`.

| Endpoint                                      | Returns                                                                                |
| :-------------------------------------------- | :------------------------------------------------------------------------------------- |
| `GET /dex/{chain}/latest-block`               | Latest block the indexer has stored, with its UNIX timestamp                           |
| `GET /dex/{chain}/asset?id={address}`         | A token, or the quote (WETH on Robinhood Chain and Ink, USDC on Arc, WHYPE on Elysium) |
| `GET /dex/{chain}/pair?id={pairId}`           | A pair: the token is `asset0`, the quote `asset1`                                      |
| `GET /dex/{chain}/events?fromBlock=&toBlock=` | Swap events in an inclusive block range, oldest first                                  |

A token trades in two pairs over its life. Before graduation the pair id is its **bonding curve address** (`0x` + 40 hex); its Uniswap v4 pool, after graduation on Robinhood Chain or from launch on Arc, Elysium and Ink, is identified by its **v4 poolId** (`0x` + 64 hex), since v4 pools live inside the PoolManager. Amounts are decimalized, `priceNative` is the token's price in the quote, and `blockTimestamp` is in seconds.

## Market Data Elsewhere

goton tokens trade in Uniswap v4 pools on networks that [GeckoTerminal](https://www.geckoterminal.com) tracks, so charts, liquidity and trades for those pools are also visible there:

- [Robinhood Chain pools on GeckoTerminal](https://www.geckoterminal.com/robinhood/pools)
- [Arc pools on GeckoTerminal](https://www.geckoterminal.com/arc/pools)
- [Elysium pools on GeckoTerminal](https://www.geckoterminal.com/elysium/pools)

A Robinhood Chain token appears there once it graduates from its bonding curve into its v4 pool; Arc, Elysium and Ink tokens trade in their v4 pool from launch. The main $GOTON token is the one on Robinhood Chain. The goton team also launched separate GOTON community tokens on Arc and Elysium; they are different tokens with their own supply, and each charges a 2% trade tax to the team, fixed at launch.

| Network         | Role            | Address                                      |
| --------------- | --------------- | -------------------------------------------- |
| Robinhood Chain | Main $GOTON     | `0xa8b876c36178e98f3142dde60c40c64fb0f8fbc9` |
| Arc             | Community token | `0x9a71AE5c0068A258d0e38E10736a69e16Eb07d86` |
| Elysium         | Community token | `0xE3060d51F616C1A4042D33ae57698333c3a17772` |

Any other token named goton is not ours.
