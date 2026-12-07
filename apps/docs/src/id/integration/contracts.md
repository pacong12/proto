# Kontrak Pintar Terverifikasi

Untuk menjaga transparansi dan keamanan, seluruh smart contract launchpad Goton di jaringan yang didukung bersifat publik, non-kustodial, dan dapat diverifikasi langsung di penjelajah blok resmi.

---

## 1. Robinhood Chain (Chain ID: 4663)

| Nama Kontrak                          | Alamat                                       | Fungsi                                                                       |
| :------------------------------------ | :------------------------------------------- | :--------------------------------------------------------------------------- |
| **Launchpad Factory (Bonding Curve)** | `0xc705CD4A255c6e59446Ae649F8786d8E94b4bA64` | Meluncurkan token & mengelola kurva bonding aktif                            |
| **Graduator (Uniswap V4)**            | `0xA7d15A5Cd49a4a9764Ef23193c54f2e9479eE377` | Memindahkan curve yang selesai ke pool v4 terkunci; siapa pun bisa memanggil |
| **Goton V4 Hook**                     | `0x02c618481f48159AA40C7D081B387056D0df20CC` | Fee pool, anti-snipe dan oracle TWAP                                         |
| **Goton V4 Router**                   | `0xdB96B5d3AEcC96643D2b95BeC4ebce6ab6ca54ff` | Swap di pool yang sudah graduate                                             |
| **Goton V4 Buyback**                  | `0x9b37b4B247036797A9f58b2cdC22dC9CeD0005e7` | Buyback dan burn yang dijaga TWAP                                            |
| **Limit Orders**                      | `0x64E912BfA84FB6166c2e6BdAc7720346C7837BF0` | Order limit, take-profit dan stop-loss dengan escrow                         |
| **Team Splitter Factory**             | `0xE59745F05aA40103bA8d87891b53A28FCbB3B1EB` | Membuat splitter tim dengan bagian tetap untuk fee kreator                   |
| **Liquidity Locker (Uniswap V4)**     | `0x7A1AD6AD30B1c9e276eD80a853E8dA897fE5D63E` | Mengunci NFT posisi LP secara permanen                                       |
| **Uniswap V3 Factory**                | `0x1f7d7550B1b028f7571E69A784071F0205FD2EfA` | Registri pool terdesentralisasi kanonikal                                    |
| **Position Manager**                  | `0x73991a25C818Bf1f1128dEAaB1492D45638DE0D3` | Pengelola posisi likuiditas terkonsentrasi                                   |
| **Swap Router**                       | `0xCaf681a66D020601342297493863E78C959E5cb2` | Rute pertukaran transaksi exact-input                                        |
| **Wrapped Ether (WETH)**              | `0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73` | Token pembungkus Ether asli                                                  |

---

## 2. Arc Network (Mainnet, Chain ID: 5042)

| Nama Kontrak                       | Alamat                                       | Fungsi                                                     |
| :--------------------------------- | :------------------------------------------- | :--------------------------------------------------------- |
| **Launchpad Factory (Uniswap V4)** | `0x73487Dc20dbD4086e3a679f98634BaA6B273C4b0` | Meluncurkan token langsung ke pool v4 terkunci             |
| **Goton V4 Hook**                  | `0x02c618481f48159AA40C7D081B387056D0df20CC` | Fee pool, anti-snipe dan oracle TWAP                       |
| **Goton V4 Router**                | `0xf08b4B11568d4ca962e8C71A1B28d6051b405E51` | Swap dibayar dengan USDC native                            |
| **Goton V4 Buyback**               | `0x740E4b321e9f8ba929f56Bc7edf19e47D7C45134` | Buyback dan burn yang dijaga TWAP                          |
| **Limit Orders**                   | `0xc88A4B7B67d8e6f68288253150A9A5F1CB071A46` | Order limit, take-profit dan stop-loss dengan escrow       |
| **Team Splitter Factory**          | `0x44BC06A5e2cF10494E3b950f88E79DBCaCb8f0dD` | Membuat splitter tim dengan bagian tetap untuk fee kreator |
| **Uniswap V4 PoolManager**         | `0x8366a39CC670B4001A1121B8F6A443A643e40951` | Singleton v4 resmi                                         |
| **Token Quote (USDC)**             | `0x3600000000000000000000000000000000000000` | USDC ERC-20 resmi sebagai pasangan (6 desimal)             |
| **Factory Lama (pra-v4)**          | `0xf94d16c9E90fCd55b75D318d0104269146612abF` | Peluncuran sebelumnya; tidak ada token baru                |

---

## 3. Elysium (Mainnet, Chain ID: 99901)

Peluncuran langsung masuk ke pool Uniswap v4 terkunci yang dipasangkan dengan HYPE native.

| Nama Kontrak                       | Alamat                                       | Fungsi                                                                         |
| :--------------------------------- | :------------------------------------------- | :----------------------------------------------------------------------------- |
| **Launchpad Factory (Uniswap V4)** | —                                            | Meluncurkan token langsung ke pool v4 terkunci, dengan harga dalam HYPE native |
| **Uniswap V4 PoolManager**         | `0xE2e105d3F7209A9DA11f83cCf3E7398a753823F1` | Singleton v4 kanonis                                                           |
| **Wrapped HYPE (WHYPE)**           | `0xbA876237B0F021A6c6D852d6c26E107997cC5E81` | Token HYPE native yang di-wrap                                                 |

---

## Audit Keamanan

Seluruh logika kontrak pintar telah diuji secara ketat melalui analisis statis (Slither), pengujian formal siklus hidup (Foundry), dan rangkaian uji regresi monorepo. Posisi likuiditas dikunci secara abadi tanpa kunci admin, celah pencetakan, atau izin penarikan sepihak.
