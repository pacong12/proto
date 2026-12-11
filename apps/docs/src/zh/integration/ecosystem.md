# 生态与收录

goton 是独立项目。它运行在公开、无需许可的网络上，并使用公开的基础设施；下列服务均不是 goton 的合作伙伴、赞助方或背书方，goton 与 Robinhood、Circle、Kinetiq 或 Uniswap Labs 均无关联。第三方的收录或提及不代表背书，本页内容也不构成投资建议。

本页列出可以在 goton.fun 之外核实 goton 及其合约的地方。

## 网络

| 网络            | Chain ID | 运行内容                                                  |
| --------------- | -------- | --------------------------------------------------------- |
| Robinhood Chain | 4663     | 联合曲线发行，毕业后进入锁定的 Uniswap v4 池，与 ETH 配对 |
| Arc             | 5042     | 直接发行到锁定的 Uniswap v4 池，与 USDC 配对              |
| Elysium         | 99901    | 直接发行到锁定的 Uniswap v4 池，与 HYPE 配对              |

将这些网络添加到钱包，请参阅[网络配置](/zh/integration/network)。

## Uniswap v4

- 每个 goton 代币都在使用 goton 自有 hook（GotonV4Hook）的 [Uniswap v4](https://docs.uniswap.org/contracts/v4/overview) 池中交易，该 hook 负责发行时确定的创作者税、防狙击保护和手续费分配。池中流动性永久锁定。
- [Swap](https://goton.fun/swap) 页面通过 Uniswap Trading API 路由其他代币的兑换；每笔交易都由你的钱包签名。

## 合约验证

- 所有 goton 合约均已在 [Sourcify](https://sourcify.dev) 验证（exact match），也可以在区块浏览器上查看，例如 [Robinhood Chain](https://robinhoodchain.blockscout.com) 和 [Arc](https://explorer.arc.io)。地址见[已验证智能合约](/zh/integration/contracts)。
- 源代码公开于 [Goton-Labs/launchpad](https://github.com/Goton-Labs/launchpad)。

## 市场数据

- 三个网络上的池子都由 GeckoTerminal 追踪；链接和官方 $GOTON 地址见[公开 API](/zh/integration/api)。

## 代币安全数据

- [GoPlus Security](https://gopluslabs.io) 覆盖 Robinhood Chain 和 Arc。goton 上代币的税由 v4 hook 收取，而不是由代币合约收取，因此只读取代币合约的扫描工具可能会把买入和卖出税显示为空。发行时设定的税率显示在 goton.fun 上每个代币的页面中。

## 目录

- [HoodL2](https://hood.link/goton)，Robinhood Chain 生态目录。
- [HEY Research Lab](https://heyresearch.xyz/project/goton)：goton 是 Verified Builder，依据是其持续发布的公开证据。

## 开发者工具

- [TypeScript SDK](/zh/integration/sdk)，在 npm 上发布为 [@goton/sdk](https://www.npmjs.com/package/@goton/sdk)。
- [公开 API](/zh/integration/api) 和 [AI 代理指南](/zh/integration/agents)。

## Stock Tokens

Robinhood Chain 上的 Robinhood Stock Tokens 是由 Robinhood Assets (Jersey) Limited 发行的代币化债务证券，有其自身的资格规则，不向美国人士提供。goton 不发行、不收录、也不配对 Stock Tokens；在 goton 上发行的代币不是 Stock Tokens，也不代表对任何股票的权利。
