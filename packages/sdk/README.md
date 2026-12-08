# @goton/sdk

TypeScript SDK for [Goton](https://goton.fun), the token launchpad on Robinhood Chain, Arc Network
and Elysium. It covers:

- **Chains and contracts**: every Goton chain with its verified contract addresses, and a viem
  `Chain` for each.
- **Public API**: tokens, market data, trades, candles, holders, orders and the DEX Screener
  adapter.
- **Trading**: quotes, buys and sells that work on the bonding curve and in the Uniswap v4 pool,
  with slippage protection.
- **Launching**: new tokens, with the fee, prebuy, tax, revenue split and vesting checked before
  anything is signed.

It is built on [viem](https://viem.sh) (a peer dependency) and is non-custodial: transactions are
signed by the wallet client you pass in.

## Install

```bash
npm install @goton/sdk viem
```

## Chains

| Chain           | Id      | Slug        | Launch model                         | Quote |
| --------------- | ------- | ----------- | ------------------------------------ | ----- |
| Robinhood Chain | `4663`  | `robinhood` | Bonding curve, then a locked v4 pool | ETH   |
| Arc Network     | `5042`  | `arc`       | Straight into a locked v4 pool       | USDC  |
| Elysium         | `99901` | `elysium`   | Straight into a locked v4 pool       | HYPE  |

```ts
import { createPublicClient, http } from 'viem';
import { getGotonChain, robinhood, toViemChain } from '@goton/sdk';

const chain = getGotonChain('arc'); // or 5042
const client = createPublicClient({ chain: toViemChain(robinhood), transport: http() });
console.log(chain.contracts.factory, chain.contracts.router);
```

## Reading the public API

```ts
import { GotonApi } from '@goton/sdk';

const api = new GotonApi(); // https://api.goton.cloud

const tokens = await api.listTokens({ limit: 20 });
const { token, marketData } = await api.getToken('0x...');
const trades = await api.getTrades('0x...', { limit: 50 });
const candles = await api.getCandles('0x...', { resolution: 300 });
const latest = await api.getLatestBlock('robinhood');
```

Failed requests throw `GotonApiError` with the API's `code` and the HTTP `status`.

## Units

Amounts are `bigint`s in raw units:

- **Native side** (what you pay on a buy, what you receive on a sell): native wei with 18 decimals
  on every chain. On Arc that is native USDC, so `parseEther('5')` is 5 USDC. The SDK converts to
  the pool's 6-decimal USDC itself; Arc amounts must be whole USDC base units (multiples of
  10^12 wei).
- **Token side**: raw token units with 18 decimals. Every Goton token has a supply of exactly
  1,000,000,000.

## Trading

```ts
import { createPublicClient, createWalletClient, http, parseEther } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { buy, getTokenState, quoteBuy, robinhood, sell, toViemChain } from '@goton/sdk';

const chain = toViemChain(robinhood);
const client = createPublicClient({ chain, transport: http() });
const wallet = createWalletClient({
  account: privateKeyToAccount(process.env.PRIVATE_KEY as `0x${string}`),
  chain,
  transport: http(),
});

const token = '0x...';
const state = await getTokenState(client, robinhood, token); // 'curve' | 'graduating' | 'pool'

const tokensOut = await quoteBuy(client, robinhood, token, parseEther('0.01'), {
  account: wallet.account.address, // needed for pool quotes, which simulate the swap
});

const buyHash = await buy(wallet, client, robinhood, {
  token,
  amountIn: parseEther('0.01'),
  slippageBps: 100, // 1%, the default
});

const sellHash = await sell(wallet, client, robinhood, {
  token,
  amountIn: tokensOut / 2n,
});
```

- `buy` and `sell` pick the route themselves: the bonding curve before graduation, `GotonV4Router`
  afterwards.
- If a curve is full but its liquidity has not moved to the pool yet, they graduate it first. Graduation
  is permissionless, and `graduate()` does it on its own.
- The floor comes from a live quote less `slippageBps`. Pass `minAmountOut` to set it yourself.
- Sells approve exactly the amount being sold when the allowance is short. The SDK never asks for
  unlimited approvals.
- `onTransaction(hash, kind)` reports each transaction as it is sent (`approve`, `graduate`,
  `trade`).

## Launching a token

```ts
import { arc, launchToken } from '@goton/sdk';
import { parseEther } from 'viem';

const { token, poolId, hash } = await launchToken(wallet, client, arc, {
  name: 'Example',
  symbol: 'EXMPL',
  logo: 'ipfs://...',
  description: 'An example token',
  twitter: 'https://x.com/example',
  prebuy: parseEther('10'), // 10 USDC; Arc needs at least 4.50
  buyTaxBps: 100, // 1%, fixed forever (0-10%)
  sellTaxBps: 100,
  split: { holdersBps: 5_000, burnBps: 2_000, creatorBps: 3_000, liquidityBps: 0 },
  vesting: { cliffSeconds: 86_400n, durationSeconds: 30n * 86_400n },
});
```

| Rule                               | Robinhood Chain | Arc                         | Elysium                     |
| ---------------------------------- | --------------- | --------------------------- | --------------------------- |
| Launch fee (read from the factory) | 0.0005 ETH      | none                        | none                        |
| Creator prebuy                     | optional        | at least 4.50 USDC          | at least 0.05 HYPE          |
| Buy / sell tax                     | 0-10% each      | 0-10%, at least one above 0 | 0-10%, at least one above 0 |
| Prebuy cap                         | 5% of supply    | 5% of supply                | 5% of supply                |

The launch fee and the minimum prebuy are read from the factory at launch time, so they always
match the live contract. `split` divides the creator's share of pool fees and taxes and must add up
to 10000 bps; it defaults to everything to the creator. `vesting` locks the prebuy in the chain's
vesting vault: nothing before the cliff, then linear until the end.

## Contracts and ABIs

The ABIs the SDK calls are exported (`bondingCurveAbi`, `launchpadV2FactoryAbi`,
`gotonInPoolV4FactoryAbi`, `gotonV4GraduatorAbi`, `gotonV4RouterAbi`) for direct use with viem.
All contracts are verified on Sourcify and owned by a 2-of-3 Safe; the full list is at
<https://docs.goton.fun/integration/contracts>.

## Development

This package lives in the Goton monorepo (`packages/sdk`).

```bash
bun run nx run @goton/sdk:test       # unit tests
bun run nx run @goton/sdk:build      # dist/ (ESM and type declarations)
cd packages/sdk && bun run sync-abis # refresh src/abis.ts after a contract change
```

The ABIs and the chain table are copies, so the published package does not depend on any private
workspace package. `test/sync.spec.ts` fails as soon as they drift from `@goton/contracts-abi` or
the `@goton/shared-types` defaults.

The package is marked `private` until the first release. To publish, remove `"private": true`, then
run `npm publish` from `packages/sdk`.

## License

MIT
