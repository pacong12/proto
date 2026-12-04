# Keeper

The keeper is a hot wallet the API uses to send routine transactions on every enabled chain. It runs for
as long as the platform runs, so its gas balance needs topping up from time to time.

Address, the same on every chain:

```text
0xBD9bF0c94ed97f172B4BDaa01F62Ab29ddB688E3
```

It is also stored as the repository variable `KEEPER_ADDRESS`, which the smoke checks read.

## What it does

`apps/api/src/app/jobs.ts` starts one set of keepers per chain, sharing the one wallet. They run one at a
time so their transactions never share a nonce.

| Job              | What it sends                                                                  | Default interval                         |
| ---------------- | ------------------------------------------------------------------------------ | ---------------------------------------- |
| Fee collection   | Collects pool LP fees and flushes held swap tax into each token's fee splitter | With the buyback cycle                   |
| Buyback and burn | TWAP-guarded buyback (`GotonV4Buyback`); the contract enforces the price guard | `BUYBACK_KEEPER_INTERVAL_MS`, 10 minutes |
| Fee release      | Pays the accrued protocol and liquidity shares to their vaults                 | With the buyback cycle                   |
| Limit orders     | Executes fillable limit, take-profit and stop-loss orders (`GotonLimitOrders`) | `LIMIT_ORDER_KEEPER_INTERVAL_MS`, 15 s   |
| Graduation       | Graduates bonding curves that reached their target (Robinhood)                 | `GRADUATION_KEEPER_INTERVAL_MS`, 30 s    |

A transaction is skipped when it would move less than `KEEPER_MIN_QUOTE_<SLUG>` (the chain's
`keeper.minQuote` in `packages/shared-types/src/chains/`). With no trading activity the keeper spends
almost no gas, and spending grows with activity.

Only limit orders pay the keeper back: the executor earns `EXECUTOR_FEE_BPS` (0.1%) of each order. All
other jobs cost gas with no refund.

## Why a hot key is acceptable

- The wallet only ever holds gas. It never holds protocol funds.
- Every function it calls is permissionless. The contracts give it no role, so it cannot redirect funds or
  choose a bad price.
- A leaked key loses only the gas balance. Replace it by funding a new key, putting it in the secret file
  below and restarting the API. No contract changes are needed.

## Where the key lives

The API reads the key from `KEEPER_PRIVATE_KEY_FILE`, a Docker secret mounted at
`/run/secrets/keeper_private_key`. On the VPS the file is `/home/deploy/secrets/keeper_private_key`
(mode 0400, owner `deploy`, uid 1000, the API's user), and `.env` holds only `KEEPER_PRIVATE_KEY_FILE_HOST`
pointing at it. Without a file, the API falls back to `KEEPER_PRIVATE_KEY`; with neither, the keepers stay
off. See `docs/KEY-CUSTODY.md`.

Never paste the key into chat, an issue or a commit. To check which address a key belongs to, derive it on
the VPS and compare it with `KEEPER_ADDRESS`; do not print the key itself.

## Monitoring

`scripts/smoke.ts` runs every hour (`.github/workflows/smoke.yml`) and checks the keeper's balance on each
chain against `keeper.minGasWei`. A failed run emails the repository admins with a message such as:

```text
FAIL  keeper: elysium gas balance: 0 HYPE left, top up 0xBD9b...88E3
```

Run the checks by hand after a top-up: **Actions** > **Post-deploy Smoke Checks** > **Run workflow**, or
`gh workflow run smoke.yml --ref main`.

## Funding

Send the chain's native gas token to the address above, on the right network.

| Chain     | Chain ID | Gas token                                 | Smoke check minimum (`minGasWei`) | Suggested balance |
| --------- | -------- | ----------------------------------------- | --------------------------------- | ----------------- |
| Robinhood | 4663     | ETH                                       | 0.0002 ETH                        | 0.002 ETH         |
| Arc       | 5042     | USDC (native, 18 decimals in `msg.value`) | 0.2 USDC                          | 2 USDC            |
| Elysium   | 99901    | HYPE                                      | 0.01 HYPE                         | 0.1 HYPE          |

Top up to the suggested balance whenever a smoke check reports a chain below its minimum. Check the
network before sending: Elysium is chain 99901, not HyperEVM.

To read the current balances:

```bash
A=0xBD9bF0c94ed97f172B4BDaa01F62Ab29ddB688E3
cast balance --ether $A --rpc-url https://rpc.mainnet.chain.robinhood.com
cast balance --ether $A --rpc-url https://rpc.mainnet.arc.io
cast balance --ether $A --rpc-url https://rpc.elysium.kinetiq.xyz
```

Some Indonesian ISPs block the Robinhood RPC hostname. If the first command fails, run it from the VPS.
