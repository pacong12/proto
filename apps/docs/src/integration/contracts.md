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
| **Vesting Vault**                     | `0x73487Dc20dbD4086e3a679f98634BaA6B273C4b0` | Locks the creator prebuy under linear vesting with a cliff      |
| **Fee Splitter Deployer**             | `0x0f1E83F30f69e11ffF5827813B66a0168d8B3fEf` | Deploys the per-token creator fee splitter                      |
| **Uniswap V4 PoolManager**            | `0x8366a39CC670B4001A1121B8F6A443A643e40951` | Canonical v4 singleton                                          |
| **Wrapped Ether (WETH)**              | `0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73` | Canonical wrapped native Ether token                            |

---

## 2. Arc Network (Mainnet, Chain ID: 5042)

| Contract Name                      | Address                                      | Function                                                   |
| :--------------------------------- | :------------------------------------------- | :--------------------------------------------------------- |
| **Launchpad Factory (Uniswap V4)** | `0x73487Dc20dbD4086e3a679f98634BaA6B273C4b0` | Launches tokens straight into their locked v4 pool         |
| **Goton V4 Hook**                  | `0x02c618481f48159AA40C7D081B387056D0df20CC` | Pool fees, anti-snipe and TWAP oracle                      |
| **Goton V4 Router**                | `0xf08b4B11568d4ca962e8C71A1B28d6051b405E51` | Swaps paid in native USDC                                  |
| **Goton V4 Buyback**               | `0x740E4b321e9f8ba929f56Bc7edf19e47D7C45134` | TWAP-guarded buyback and burn                              |
| **Limit Orders**                   | `0xc88A4B7B67d8e6f68288253150A9A5F1CB071A46` | Escrowed limit, take-profit and stop-loss orders           |
| **Team Splitter Factory**          | `0x44BC06A5e2cF10494E3b950f88E79DBCaCb8f0dD` | Creates fixed-share team splitters for creator fees        |
| **Vesting Vault**                  | `0x0f1E83F30f69e11ffF5827813B66a0168d8B3fEf` | Locks the creator prebuy under linear vesting with a cliff |
| **Fee Splitter Deployer**          | `0xA7d15A5Cd49a4a9764Ef23193c54f2e9479eE377` | Deploys the per-token creator fee splitter                 |
| **Uniswap V4 PoolManager**         | `0x8366a39CC670B4001A1121B8F6A443A643e40951` | Canonical v4 singleton                                     |
| **Canonical Quote Token (USDC)**   | `0x3600000000000000000000000000000000000000` | Canonical ERC-20 USDC pair currency (6 dec)                |
| **Legacy Factory (pre-v4)**        | `0xf94d16c9E90fCd55b75D318d0104269146612abF` | Earlier launches; no new tokens                            |

---

## 3. Elysium (Mainnet, Chain ID: 99901)

Launches go straight into a locked Uniswap v4 pool paired with native HYPE.

| Contract Name                      | Address                                      | Function                                                                  |
| :--------------------------------- | :------------------------------------------- | :------------------------------------------------------------------------ |
| **Launchpad Factory (Uniswap V4)** | `0xf08b4B11568d4ca962e8C71A1B28d6051b405E51` | Launches tokens straight into their locked v4 pool, quoted in native HYPE |
| **Goton V4 Hook**                  | `0x0bEEbD2FF17C13943cB33a0249F7ae357786e0Cc` | Pool fees, anti-snipe and TWAP oracle                                     |
| **Goton V4 Router**                | `0xdB96B5d3AEcC96643D2b95BeC4ebce6ab6ca54ff` | Swaps paid in native HYPE                                                 |
| **Goton V4 Buyback**               | `0x9b37b4B247036797A9f58b2cdC22dC9CeD0005e7` | TWAP-guarded buyback and burn                                             |
| **Limit Orders**                   | `0x64E912BfA84FB6166c2e6BdAc7720346C7837BF0` | Escrowed limit, take-profit and stop-loss orders                          |
| **Team Splitter Factory**          | `0xE59745F05aA40103bA8d87891b53A28FCbB3B1EB` | Creates fixed-share team splitters for creator fees                       |
| **Vesting Vault**                  | `0x73487Dc20dbD4086e3a679f98634BaA6B273C4b0` | Locks the creator prebuy under linear vesting with a cliff                |
| **Fee Splitter Deployer**          | `0xc705CD4A255c6e59446Ae649F8786d8E94b4bA64` | Deploys the per-token creator fee splitter                                |
| **Uniswap V4 PoolManager**         | `0xE2e105d3F7209A9DA11f83cCf3E7398a753823F1` | Canonical v4 singleton                                                    |
| **Wrapped HYPE (WHYPE)**           | `0xbA876237B0F021A6c6D852d6c26E107997cC5E81` | Canonical wrapped native HYPE token                                       |

---

## 4. Ink (Mainnet, Chain ID: 57073)

Launches go straight into a locked Uniswap v4 pool paired with native ETH, with a 0.0005 ETH launch fee instead of a mandatory prebuy.

| Contract Name                      | Address                                      | Function                                                                 |
| :--------------------------------- | :------------------------------------------- | :----------------------------------------------------------------------- |
| **Launchpad Factory (Uniswap V4)** | `0x530905DEeF3e99A8fA3F9290454550adEf70Cf88` | Launches tokens straight into their locked v4 pool, quoted in native ETH |
| **Goton V4 Hook**                  | `0xa4Cc43fD5238a0894D7682fb31BCBdA1954b60Cc` | Pool fees, anti-snipe and TWAP oracle                                    |
| **Goton V4 Router**                | `0xD097E412ea2A914B0caccdaAe560bECE11285342` | Swaps paid in native ETH                                                 |
| **Goton V4 Buyback**               | `0x8C6BE1E7ab15B01054CC8C88dB4d3244de9b5F56` | TWAP-guarded buyback and burn                                            |
| **Vesting Vault**                  | `0x4A90F3f490fa660000755D816101b926692e0238` | Locks the creator prebuy under linear vesting with a cliff               |
| **Fee Splitter Deployer**          | `0xa1EF0B9a1eF523D7C38ccaedBDe641bC082f9e28` | Deploys the per-token creator fee splitter                               |
| **Uniswap V4 PoolManager**         | `0x360E68faCcca8cA495c1B759Fd9EEe466db9FB32` | Canonical v4 singleton                                                   |
| **Wrapped Ether (WETH)**           | `0x4200000000000000000000000000000000000006` | Canonical wrapped native ETH token                                       |

Tokens launched before 26 December 2026 came from the first Ink stack (factory `0x0f1E83F30f69e11ffF5827813B66a0168d8B3fEf`, hook `0xcb09e7188198b1419e3d2d3875EDa833D133A0cC`, buyback `0xc705CD4A255c6e59446Ae649F8786d8E94b4bA64`). Their pools keep that hook; swaps go through the router above.

---

## Security Audits

All smart contract logic has been rigorously tested through static analysis (Slither), formal lifecycle tests (Foundry), and monorepo regression suites. Liquidity positions are permanently locked without admin keys, mint backdoors, or withdrawal permissions.
