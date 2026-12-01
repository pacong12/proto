# Konfigurasi Jaringan & Pengaturan Dompet

Goton beroperasi sebagai launchpad multi-chain yang mendukung **Robinhood Chain Layer 2** dan **Arc Network (Circle Stablecoin L1)**, menghadirkan kecepatan transaksi tinggi, latensi rendah, dan biaya eksekusi yang stabil.

Untuk berinteraksi dengan Goton, tambahkan jaringan yang diinginkan ke dompet Web3 Anda.

---

## 1. Robinhood Chain (Mainnet)

| Parameter              | Nilai                                     |
| :--------------------- | :---------------------------------------- |
| **Nama Jaringan**      | Robinhood Chain                           |
| **RPC URL**            | `https://rpc.mainnet.chain.robinhood.com` |
| **Chain ID**           | `4663`                                    |
| **Simbol Mata Uang**   | `ETH` (18 desimal)                        |
| **URL Block Explorer** | `https://robinhoodchain.blockscout.com`   |

---

## 2. Arc Network (Circle Stablecoin L1)

| Parameter              | Nilai                                                      |
| :--------------------- | :--------------------------------------------------------- |
| **Nama Jaringan**      | Arc Network (Mainnet)                                      |
| **RPC URL**            | `https://rpc.mainnet.arc.io`                               |
| **Chain ID**           | `5042` (`0x13b2`)                                          |
| **Simbol Mata Uang**   | `USDC` (Gas Asli: 18 desimal msg.value / 6 desimal ERC-20) |
| **URL Block Explorer** | `https://explorer.arc.io`                                  |

---

## 3. Elysium (Mainnet, segera hadir)

Peluncuran Goton di Elysium belum aktif; jaringan ini muncul di menu pilihan jaringan setelah kontraknya di-deploy.

| Parameter              | Nilai                                  |
| :--------------------- | :------------------------------------- |
| **Nama Jaringan**      | Elysium                                |
| **RPC URL**            | `https://rpc.elysium.kinetiq.xyz`      |
| **Chain ID**           | `99901` (`0x1863d`)                    |
| **Simbol Mata Uang**   | `HYPE` (18 desimal)                    |
| **URL Block Explorer** | `https://elysium.kinetiq.xyz/explorer` |

---

## Koneksi Satu Klik & Pergantian Jaringan

Saat membuka [%APP_HOST%](%APP_URL%), sistem secara otomatis mendeteksi jaringan dompet Anda dan menyediakan opsi perpindahan instan antara **Robinhood Chain** dan **Arc Network** melalui menu pilihan jaringan di bilah navigasi atas.
