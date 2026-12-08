# TypeScript SDK

[`@goton/sdk`](https://www.npmjs.com/package/@goton/sdk) lets bots, wallets, dashboards and other integrators launch and trade Goton tokens and read the [Public API](./api.md) from TypeScript or JavaScript. It is built on [viem](https://viem.sh), MIT licensed and non-custodial: every transaction is signed by the wallet client you pass in.

```bash
npm install @goton/sdk viem
```

It needs Node.js 18 or later (or any modern browser bundler) and works with viem 2.

---

## What It Covers

| Area      | Functions                                                                  |
| :-------- | :------------------------------------------------------------------------- |
| Chains    | `robinhood`, `arc`, `elysium`, `getGotonChain`, `toViemChain`              |
| API       | `GotonApi`: tokens, market data, trades, candles, holders, orders, adapter |
| Trading   | `getTokenState`, `quoteBuy`, `quoteSell`, `buy`, `sell`, `graduate`        |
| Launching | `launchToken`, `validateLaunch`                                            |
| Contracts | The ABIs it calls, for direct use with viem                                |

Each chain object carries its chain id, quote currency and the [verified contract addresses](./contracts.md):

| Chain           | Chain ID | Slug        | Launch model                         | Quote |
| :-------------- | :------- | :---------- | :----------------------------------- | :---- |
| Robinhood Chain | `4663`   | `robinhood` | Bonding curve, then a locked v4 pool | ETH   |
| Arc Network     | `5042`   | `arc`       | Straight into a locked v4 pool       | USDC  |
| Elysium         | `99901`  | `elysium`   | Straight into a locked v4 pool       | HYPE  |

---

## Reading Data

```ts
import { GotonApi } from '@goton/sdk';

const api = new GotonApi(); // https://api.goton.cloud

const tokens = await api.listTokens({ limit: 20 });
const { token, marketData } = await api.getToken('0x...');
const trades = await api.getTrades('0x...', { limit: 50 });
const candles = await api.getCandles('0x...', { resolution: 300 });
const latest = await api.getLatestBlock('robinhood');
```

Every method returns the response's `data`. A failed request throws `GotonApiError` with the API's error `code` and the HTTP `status`.

---

## Setting Up Clients

```ts
import { createPublicClient, createWalletClient, custom, http } from 'viem';
import { robinhood, toViemChain } from '@goton/sdk';

const chain = toViemChain(robinhood);
const client = createPublicClient({ chain, transport: http() });

const [address] = await window.ethereum.request({ method: 'eth_requestAccounts' });
const signer = createWalletClient({ account: address, chain, transport: custom(window.ethereum) });
```

On a server, use `privateKeyToAccount` from `viem/accounts` instead of a browser wallet. The SDK refuses a wallet client that is connected to a different chain.

---

## Trading

```ts
import { buy, getTokenState, quoteBuy, sell } from '@goton/sdk';
import { parseEther } from 'viem';

const token = '0x...';
const state = await getTokenState(client, robinhood, token); // 'curve' | 'graduating' | 'pool'

const tokensOut = await quoteBuy(client, robinhood, token, parseEther('0.01'), {
  account: address, // pool quotes simulate the swap, so they need the trader's address
});

await buy(signer, client, robinhood, {
  token,
  amountIn: parseEther('0.01'),
  slippageBps: 100, // 1%, the default
});

await sell(signer, client, robinhood, { token, amountIn: tokensOut / 2n });
```

- **Routing**: `buy` and `sell` trade on the bonding curve before graduation and through the Goton v4 router afterwards. If a curve is full but has not graduated yet, they graduate it first (anyone can).
- **Slippage**: the minimum output comes from a live quote less `slippageBps`. Pass `minAmountOut` to set it yourself.
- **Approvals**: a sell approves exactly the amount being sold when the allowance is short, never an unlimited amount.
- **Progress**: `onTransaction(hash, kind)` reports each transaction as it is sent (`approve`, `graduate` or `trade`).

---

## Launching a Token

```ts
import { arc, launchToken } from '@goton/sdk';
import { parseEther } from 'viem';

const { token, poolId } = await launchToken(signer, client, arc, {
  name: 'Example',
  symbol: 'EXMPL',
  logo: 'ipfs://...',
  description: 'An example token',
  prebuy: parseEther('10'), // 10 USDC
  buyTaxBps: 100, // 1%, fixed forever
  sellTaxBps: 100,
  split: { holdersBps: 5_000, burnBps: 2_000, creatorBps: 3_000, liquidityBps: 0 },
  vesting: { cliffSeconds: 86_400n, durationSeconds: 30n * 86_400n },
});
```

The launch fee and the minimum prebuy are read from the factory when you launch, so they always match the live contract. Launches the contract would reject are refused before anything is signed:

| Rule           | Robinhood Chain | Arc                          | Elysium                      |
| :------------- | :-------------- | :--------------------------- | :--------------------------- |
| Launch fee     | 0.0005 ETH      | None                         | None                         |
| Creator prebuy | Optional        | At least 4.50 USDC           | At least 0.05 HYPE           |
| Buy/sell tax   | 0-10% each      | 0-10%, at least one above 0% | 0-10%, at least one above 0% |
| Prebuy cap     | 5% of supply    | 5% of supply                 | 5% of supply                 |

`split` divides the creator's share of pool fees and taxes (see [Creator Fees & Rewards](/protocol/fees-and-burns)) and must add up to 10,000 bps; by default everything goes to the creator. `vesting` locks the prebuy in the vesting vault: nothing before the cliff, then linear until the end (see [Holder Dividends & Vesting](/protocol/dividends-and-vesting)).

---

## Units

All amounts are `bigint`s in raw units:

- **Native side** (what a buy spends and a sell returns): wei with 18 decimals on every chain. On Arc this is native USDC, so `parseEther('5')` is 5 USDC; the SDK converts to the pool's 6-decimal USDC itself, and Arc amounts must be whole USDC base units (multiples of 10^12 wei).
- **Token side**: raw units with 18 decimals. Every Goton token has a fixed supply of 1,000,000,000.

---

## Source & Versions

The SDK lives in the Goton monorepo under `packages/sdk`. Its ABIs and contract addresses are kept in sync with the deployed contracts by automated tests, and releases are published to npm as [`@goton/sdk`](https://www.npmjs.com/package/@goton/sdk).
