# TypeScript SDK

[`@goton/sdk`](https://www.npmjs.com/package/@goton/sdk) 让机器人、钱包、仪表盘和其他集成方可以用 TypeScript 或 JavaScript 发行和交易 Goton 代币，并读取[公开 API](./api.md)。它基于 [viem](https://viem.sh) 构建，采用 MIT 许可，且为非托管：每笔交易都由你传入的钱包客户端签名。

```bash
npm install @goton/sdk viem
```

需要 Node.js 18 或更高版本（或任意现代浏览器打包工具），并兼容 viem 2。

---

## 功能范围

| 模块 | 函数                                                                |
| :--- | :------------------------------------------------------------------ |
| 网络 | `robinhood`、`arc`、`elysium`、`getGotonChain`、`toViemChain`       |
| API  | `GotonApi`：代币、行情、成交、K 线、持有者、订单、适配器接口        |
| 交易 | `getTokenState`、`quoteBuy`、`quoteSell`、`buy`、`sell`、`graduate` |
| 发行 | `launchToken`、`validateLaunch`                                     |
| 合约 | SDK 调用的 ABI，可直接配合 viem 使用                                |

每个网络对象包含链 ID、计价币种和[已验证的合约地址](./contracts.md)：

| 网络            | 链 ID   | Slug        | 发行模式                       | 计价 |
| :-------------- | :------ | :---------- | :----------------------------- | :--- |
| Robinhood Chain | `4663`  | `robinhood` | 联合曲线，之后进入锁定的 v4 池 | ETH  |
| Arc Network     | `5042`  | `arc`       | 直接进入锁定的 v4 池           | USDC |
| Elysium         | `99901` | `elysium`   | 直接进入锁定的 v4 池           | HYPE |

---

## 读取数据

```ts
import { GotonApi } from '@goton/sdk';

const api = new GotonApi(); // https://api.goton.cloud

const tokens = await api.listTokens({ limit: 20 });
const { token, marketData } = await api.getToken('0x...');
const trades = await api.getTrades('0x...', { limit: 50 });
const candles = await api.getCandles('0x...', { resolution: 300 });
const latest = await api.getLatestBlock('robinhood');
```

每个方法返回响应中的 `data`。请求失败时抛出 `GotonApiError`，包含 API 的错误 `code` 和 HTTP `status`。

---

## 创建客户端

```ts
import { createPublicClient, createWalletClient, custom, http } from 'viem';
import { robinhood, toViemChain } from '@goton/sdk';

const chain = toViemChain(robinhood);
const client = createPublicClient({ chain, transport: http() });

const [address] = await window.ethereum.request({ method: 'eth_requestAccounts' });
const signer = createWalletClient({ account: address, chain, transport: custom(window.ethereum) });
```

在服务器上，请用 `viem/accounts` 中的 `privateKeyToAccount` 代替浏览器钱包。如果钱包客户端连接的是其他网络，SDK 会拒绝执行。

---

## 交易

```ts
import { buy, getTokenState, quoteBuy, sell } from '@goton/sdk';
import { parseEther } from 'viem';

const token = '0x...';
const state = await getTokenState(client, robinhood, token); // 'curve' | 'graduating' | 'pool'

const tokensOut = await quoteBuy(client, robinhood, token, parseEther('0.01'), {
  account: address, // 池内报价会模拟兑换，因此需要交易者地址
});

await buy(signer, client, robinhood, {
  token,
  amountIn: parseEther('0.01'),
  slippageBps: 100, // 1%，默认值
});

await sell(signer, client, robinhood, { token, amountIn: tokensOut / 2n });
```

- **路由**：`buy` 和 `sell` 在毕业前于联合曲线上交易，毕业后通过 Goton v4 路由合约交易。如果曲线已满但尚未毕业，会先执行毕业（任何人都可以执行）。
- **滑点**：最低输出取自实时报价减去 `slippageBps`。也可以传入 `minAmountOut` 自行设定。
- **授权**：卖出时若授权额度不足，只授权本次卖出的数量，绝不做无限授权。
- **进度**：`onTransaction(hash, kind)` 会在每笔交易发出时回调（`approve`、`graduate` 或 `trade`）。

---

## 发行代币

```ts
import { arc, launchToken } from '@goton/sdk';
import { parseEther } from 'viem';

const { token, poolId } = await launchToken(signer, client, arc, {
  name: 'Example',
  symbol: 'EXMPL',
  logo: 'ipfs://...',
  description: '示例代币',
  prebuy: parseEther('10'), // 10 USDC
  buyTaxBps: 100, // 1%，永久固定
  sellTaxBps: 100,
  split: { holdersBps: 5_000, burnBps: 2_000, creatorBps: 3_000, liquidityBps: 0 },
  vesting: { cliffSeconds: 86_400n, durationSeconds: 30n * 86_400n },
});
```

发行费和最低预购额在发行时从工厂合约读取，因此始终与链上合约一致。合约会拒绝的发行会在签名前被拦截：

| 规则        | Robinhood Chain | Arc                    | Elysium                |
| :---------- | :-------------- | :--------------------- | :--------------------- |
| 发行费      | 0.0005 ETH      | 无                     | 无                     |
| 创作者预购  | 可选            | 至少 4.50 USDC         | 至少 0.05 HYPE         |
| 买入/卖出税 | 各 0-10%        | 0-10%，至少一项大于 0% | 0-10%，至少一项大于 0% |
| 预购上限    | 供应量的 5%     | 供应量的 5%            | 供应量的 5%            |

`split` 用于分配创作者在池手续费和税收中的份额（参见[创作者收益与回购销毁机制](/zh/protocol/fees-and-burns)），总和必须为 10,000 bps；默认全部归创作者。`vesting` 将预购代币锁入线性解锁金库：悬崖期前不可领取，之后线性释放至结束（参见[持有者分红与线性解锁](/zh/protocol/dividends-and-vesting)）。

---

## 单位

所有数量均为原始单位的 `bigint`：

- **原生币一侧**（买入花费、卖出所得）：每条链上均为 18 位小数的 wei。在 Arc 上即原生 USDC，所以 `parseEther('5')` 表示 5 USDC；SDK 会自动换算为池子使用的 6 位小数 USDC，Arc 上的数量必须是完整的 USDC 最小单位（10^12 wei 的整数倍）。
- **代币一侧**：18 位小数的原始单位。每个 Goton 代币的总供应量固定为 1,000,000,000。

---

## 源码与版本

SDK 位于 Goton monorepo 的 `packages/sdk` 目录。其 ABI 和合约地址通过自动化测试与已部署的合约保持同步，版本发布到 npm 的 [`@goton/sdk`](https://www.npmjs.com/package/@goton/sdk)。
