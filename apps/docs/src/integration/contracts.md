# Verified Smart Contracts

For transparency and safety, all Goton launchpad contracts across supported networks are public, non-custodial, and verifiable on the official block explorers.

---

## 1. Robinhood Chain (Chain ID: 4663)

| Contract Name                         | Address                                      | Function                                                        |
| :------------------------------------ | :------------------------------------------- | :-------------------------------------------------------------- |
| **Launchpad Factory (Bonding Curve)** | `0xc705CD4A255c6e59446Ae649F8786d8E94b4bA64` | Deploys tokens and active bonding curves                        |
| **Graduator (Uniswap V4)**            | `0xA7d15A5Cd49a4a9764Ef23193c54f2e9479eE377` | Moves a finished curve into its locked v4 pool; anyone can call |
| **Goton V4 Hook**                     | `0x02c618481f48159AA40C7D081B387056D0df20CC` | Pool fees, anti-snipe and TWAP oracle                           |
| **Goton V4 Router**                   | `0xdB96B5d3AEcC96643D2b95BeC4ebce6ab6ca54ff` | Swaps on graduated pools                                        |
| **Goton V4 Buyback**                  | `0x9b37b4B247036797A9f58b2cdC22dC9CeD0005e7` | TWAP-guarded buyback and burn                                   |
| **Limit Orders**                      | `0x64E912BfA84FB6166c2e6BdAc7720346C7837BF0` | Escrowed limit, take-profit and stop-loss orders                |
| **Team Splitter Factory**             | `0xE59745F05aA40103bA8d87891b53A28FCbB3B1EB` | Creates fixed-share team splitters for creator fees             |
| **Liquidity Locker (Uniswap V4)**     | `0x7A1AD6AD30B1c9e276eD80a853E8dA897fE5D63E` | Holds and permanently locks LP position NFTs                    |
| **Uniswap V3 Factory**                | `0x1f7d7550B1b028f7571E69A784071F0205FD2EfA` | Canonical decentralized pool registry                           |
| **Position Manager**                  | `0x73991a25C818Bf1f1128dEAaB1492D45638DE0D3` | Concentrated liquidity position NFT manager                     |
| **Swap Router**                       | `0xCaf681a66D020601342297493863E78C959E5cb2` | Direct trade and exact-input swap routing                       |
| **Wrapped Ether (WETH)**              | `0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73` | Canonical wrapped native Ether token                            |

---

## 2. Arc Network (Mainnet, Chain ID: 5042)

| Contract Name                      | Address                                      | Function                                            |
| :--------------------------------- | :------------------------------------------- | :-------------------------------------------------- |
| **Launchpad Factory (Uniswap V4)** | `0x73487Dc20dbD4086e3a679f98634BaA6B273C4b0` | Launches tokens straight into their locked v4 pool  |
| **Goton V4 Hook**                  | `0x02c618481f48159AA40C7D081B387056D0df20CC` | Pool fees, anti-snipe and TWAP oracle               |
| **Goton V4 Router**                | `0xf08b4B11568d4ca962e8C71A1B28d6051b405E51` | Swaps paid in native USDC                           |
| **Goton V4 Buyback**               | `0x740E4b321e9f8ba929f56Bc7edf19e47D7C45134` | TWAP-guarded buyback and burn                       |
| **Limit Orders**                   | `0xc88A4B7B67d8e6f68288253150A9A5F1CB071A46` | Escrowed limit, take-profit and stop-loss orders    |
| **Team Splitter Factory**          | `0x44BC06A5e2cF10494E3b950f88E79DBCaCb8f0dD` | Creates fixed-share team splitters for creator fees |
| **Uniswap V4 PoolManager**         | `0x8366a39CC670B4001A1121B8F6A443A643e40951` | Canonical v4 singleton                              |
| **Canonical Quote Token (USDC)**   | `0x3600000000000000000000000000000000000000` | Canonical ERC-20 USDC pair currency (6 dec)         |
| **Legacy Factory (pre-v4)**        | `0xf94d16c9E90fCd55b75D318d0104269146612abF` | Earlier launches; no new tokens                     |

---

## 3. Elysium (Mainnet, Chain ID: 99901)

Launches go straight into a locked Uniswap v4 pool paired with native HYPE.

| Contract Name                      | Address                                      | Function                                                                  |
| :--------------------------------- | :------------------------------------------- | :------------------------------------------------------------------------ |
| **Launchpad Factory (Uniswap V4)** | —                                            | Launches tokens straight into their locked v4 pool, quoted in native HYPE |
| **Uniswap V4 PoolManager**         | `0xE2e105d3F7209A9DA11f83cCf3E7398a753823F1` | Canonical v4 singleton                                                    |
| **Wrapped HYPE (WHYPE)**           | `0xbA876237B0F021A6c6D852d6c26E107997cC5E81` | Canonical wrapped native HYPE token                                       |

---

## Security Audits

All smart contract logic has been rigorously tested through static analysis (Slither), formal lifecycle tests (Foundry), and monorepo regression suites. Liquidity positions are permanently locked without admin keys, mint backdoors, or withdrawal permissions.
