# 已验证官方智能合约

为了保证透明性与资产安全，Goton Launchpad 在各网络上部署的核心合约均完全开源、非托管，并已在官方区块浏览器上完成代码验证。

---

## 1. Robinhood Chain (Chain ID: 4663)

| 合约名称                          | 合约地址                                     | 核心功能                                     |
| :-------------------------------- | :------------------------------------------- | :------------------------------------------- |
| **Launchpad Factory (联合曲线)**  | `0xc705CD4A255c6e59446Ae649F8786d8E94b4bA64` | 部署代币并开启链上联合曲线                   |
| **Graduator (Uniswap V4)**        | `0xA7d15A5Cd49a4a9764Ef23193c54f2e9479eE377` | 将完成的曲线迁移到锁定的 v4 池，任何人可调用 |
| **Goton V4 Hook**                 | `0x02c618481f48159AA40C7D081B387056D0df20CC` | 池手续费、防狙击与 TWAP 预言机               |
| **Goton V4 Router**               | `0xdB96B5d3AEcC96643D2b95BeC4ebce6ab6ca54ff` | 毕业后池的兑换                               |
| **Goton V4 Buyback**              | `0x9b37b4B247036797A9f58b2cdC22dC9CeD0005e7` | 受 TWAP 保护的回购销毁                       |
| **Limit Orders**                  | `0x64E912BfA84FB6166c2e6BdAc7720346C7837BF0` | 托管的限价、止盈与止损订单                   |
| **Team Splitter Factory**         | `0xE59745F05aA40103bA8d87891b53A28FCbB3B1EB` | 为创作者费用创建固定比例的团队分账合约       |
| **Liquidity Locker (Uniswap V4)** | `0x7A1AD6AD30B1c9e276eD80a853E8dA897fE5D63E` | 永久锁定 Uniswap LP NFT 仓位                 |
| **Uniswap V3 Factory**            | `0x1f7d7550B1b028f7571E69A784071F0205FD2EfA` | 官方去中心化交易池注册表                     |
| **Position Manager**              | `0x73991a25C818Bf1f1128dEAaB1492D45638DE0D3` | 集中流动性头寸管理合约                       |
| **Swap Router**                   | `0xCaf681a66D020601342297493863E78C959E5cb2` | 去中心化交易精确输入路由合约                 |
| **Wrapped Ether (WETH)**          | `0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73` | 官方原生封装 Ether 代币                      |

---

## 2. Arc Network (主网, Chain ID: 5042)

| 合约名称                           | 合约地址                                     | 核心功能                               |
| :--------------------------------- | :------------------------------------------- | :------------------------------------- |
| **Launchpad Factory (Uniswap V4)** | `0x73487Dc20dbD4086e3a679f98634BaA6B273C4b0` | 直接在锁定的 v4 池中发行代币           |
| **Goton V4 Hook**                  | `0x02c618481f48159AA40C7D081B387056D0df20CC` | 池手续费、防狙击与 TWAP 预言机         |
| **Goton V4 Router**                | `0xf08b4B11568d4ca962e8C71A1B28d6051b405E51` | 使用原生 USDC 支付的兑换               |
| **Goton V4 Buyback**               | `0x740E4b321e9f8ba929f56Bc7edf19e47D7C45134` | 受 TWAP 保护的回购销毁                 |
| **Limit Orders**                   | `0xc88A4B7B67d8e6f68288253150A9A5F1CB071A46` | 托管的限价、止盈与止损订单             |
| **Team Splitter Factory**          | `0x44BC06A5e2cF10494E3b950f88E79DBCaCb8f0dD` | 为创作者费用创建固定比例的团队分账合约 |
| **Uniswap V4 PoolManager**         | `0x8366a39CC670B4001A1121B8F6A443A643e40951` | 官方 v4 单例合约                       |
| **报价代币 (USDC)**                | `0x3600000000000000000000000000000000000000` | 官方 ERC-20 USDC 交易对 (6 位小数)     |
| **旧版 Factory (v4 之前)**         | `0xf94d16c9E90fCd55b75D318d0104269146612abF` | 早期发行；不再创建新代币               |

---

## 3. Elysium（主网，Chain ID: 99901）

发射直接进入与原生 HYPE 配对的锁定 Uniswap v4 池。

| 合约名称                           | 地址                                         | 功能                                           |
| :--------------------------------- | :------------------------------------------- | :--------------------------------------------- |
| **Launchpad Factory (Uniswap V4)** | —                                            | 将代币直接发射到锁定的 v4 池，以原生 HYPE 计价 |
| **Uniswap V4 PoolManager**         | `0xE2e105d3F7209A9DA11f83cCf3E7398a753823F1` | 官方 v4 单例合约                               |
| **Wrapped HYPE (WHYPE)**           | `0xbA876237B0F021A6c6D852d6c26E107997cC5E81` | 官方封装的原生 HYPE 代币                       |

---

## 安全审计概述

全部智能合约逻辑均已通过严苛的静态代码扫描 (Slither)、形式化测试 (Foundry) 以及跨模块回归测试。流动性池仓位不存在任何特权提取后门。
