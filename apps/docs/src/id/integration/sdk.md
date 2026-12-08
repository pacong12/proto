# SDK TypeScript

[`@goton/sdk`](https://www.npmjs.com/package/@goton/sdk) memungkinkan bot, wallet, dashboard dan integrator lain meluncurkan serta memperdagangkan token Goton dan membaca [Public API](./api.md) dari TypeScript atau JavaScript. SDK ini dibangun di atas [viem](https://viem.sh), berlisensi MIT dan non-kustodial: setiap transaksi ditandatangani oleh wallet client yang Anda berikan.

```bash
npm install @goton/sdk viem
```

Membutuhkan Node.js 18 atau lebih baru (atau bundler browser modern) dan berjalan dengan viem 2.

---

## Cakupan

| Bagian     | Fungsi                                                               |
| :--------- | :------------------------------------------------------------------- |
| Jaringan   | `robinhood`, `arc`, `elysium`, `getGotonChain`, `toViemChain`        |
| API        | `GotonApi`: token, data pasar, trade, candle, holder, order, adapter |
| Trading    | `getTokenState`, `quoteBuy`, `quoteSell`, `buy`, `sell`, `graduate`  |
| Peluncuran | `launchToken`, `validateLaunch`                                      |
| Kontrak    | ABI yang dipanggil SDK, untuk dipakai langsung dengan viem           |

Setiap objek jaringan berisi chain id, mata uang quote dan [alamat kontrak terverifikasi](./contracts.md):

| Jaringan        | Chain ID | Slug        | Model peluncuran                     | Quote |
| :-------------- | :------- | :---------- | :----------------------------------- | :---- |
| Robinhood Chain | `4663`   | `robinhood` | Kurva bonding, lalu pool v4 terkunci | ETH   |
| Arc Network     | `5042`   | `arc`       | Langsung ke pool v4 terkunci         | USDC  |
| Elysium         | `99901`  | `elysium`   | Langsung ke pool v4 terkunci         | HYPE  |

---

## Membaca Data

```ts
import { GotonApi } from '@goton/sdk';

const api = new GotonApi(); // https://api.goton.cloud

const tokens = await api.listTokens({ limit: 20 });
const { token, marketData } = await api.getToken('0x...');
const trades = await api.getTrades('0x...', { limit: 50 });
const candles = await api.getCandles('0x...', { resolution: 300 });
const latest = await api.getLatestBlock('robinhood');
```

Setiap metode mengembalikan `data` dari respons. Permintaan yang gagal melempar `GotonApiError` berisi `code` error dari API dan `status` HTTP.

---

## Menyiapkan Client

```ts
import { createPublicClient, createWalletClient, custom, http } from 'viem';
import { robinhood, toViemChain } from '@goton/sdk';

const chain = toViemChain(robinhood);
const client = createPublicClient({ chain, transport: http() });

const [address] = await window.ethereum.request({ method: 'eth_requestAccounts' });
const signer = createWalletClient({ account: address, chain, transport: custom(window.ethereum) });
```

Di server, gunakan `privateKeyToAccount` dari `viem/accounts` sebagai pengganti wallet browser. SDK menolak wallet client yang tersambung ke jaringan lain.

---

## Trading

```ts
import { buy, getTokenState, quoteBuy, sell } from '@goton/sdk';
import { parseEther } from 'viem';

const token = '0x...';
const state = await getTokenState(client, robinhood, token); // 'curve' | 'graduating' | 'pool'

const tokensOut = await quoteBuy(client, robinhood, token, parseEther('0.01'), {
  account: address, // quote pool menyimulasikan swap, jadi butuh alamat trader
});

await buy(signer, client, robinhood, {
  token,
  amountIn: parseEther('0.01'),
  slippageBps: 100, // 1%, nilai bawaan
});

await sell(signer, client, robinhood, { token, amountIn: tokensOut / 2n });
```

- **Rute**: `buy` dan `sell` bertransaksi di kurva bonding sebelum graduation dan lewat router v4 Goton setelahnya. Jika kurva sudah penuh tetapi belum graduate, keduanya menjalankan graduation lebih dulu (siapa pun boleh).
- **Slippage**: batas minimum hasil diambil dari quote langsung dikurangi `slippageBps`. Isi `minAmountOut` untuk menentukannya sendiri.
- **Approval**: penjualan hanya meng-approve jumlah yang dijual saat allowance kurang, tidak pernah tanpa batas.
- **Progres**: `onTransaction(hash, kind)` melaporkan setiap transaksi saat dikirim (`approve`, `graduate` atau `trade`).

---

## Meluncurkan Token

```ts
import { arc, launchToken } from '@goton/sdk';
import { parseEther } from 'viem';

const { token, poolId } = await launchToken(signer, client, arc, {
  name: 'Example',
  symbol: 'EXMPL',
  logo: 'ipfs://...',
  description: 'Token contoh',
  prebuy: parseEther('10'), // 10 USDC
  buyTaxBps: 100, // 1%, tetap selamanya
  sellTaxBps: 100,
  split: { holdersBps: 5_000, burnBps: 2_000, creatorBps: 3_000, liquidityBps: 0 },
  vesting: { cliffSeconds: 86_400n, durationSeconds: 30n * 86_400n },
});
```

Biaya peluncuran dan prebuy minimum dibaca dari factory saat Anda meluncurkan, sehingga selalu sesuai dengan kontrak yang berjalan. Peluncuran yang akan ditolak kontrak dihentikan sebelum ada yang ditandatangani:

| Aturan           | Robinhood Chain     | Arc                            | Elysium                        |
| :--------------- | :------------------ | :----------------------------- | :----------------------------- |
| Biaya peluncuran | 0.0005 ETH          | Tidak ada                      | Tidak ada                      |
| Prebuy kreator   | Opsional            | Minimal 4.50 USDC              | Minimal 0.05 HYPE              |
| Pajak beli/jual  | 0-10% masing-masing | 0-10%, minimal satu di atas 0% | 0-10%, minimal satu di atas 0% |
| Batas prebuy     | 5% supply           | 5% supply                      | 5% supply                      |

`split` membagi bagian kreator dari fee pool dan pajak (lihat [Fee Kreator & Mekanisme Pembakaran](/id/protocol/fees-and-burns)) dan harus berjumlah 10.000 bps; secara bawaan semuanya untuk kreator. `vesting` mengunci prebuy di vesting vault: tidak ada yang cair sebelum cliff, lalu linear sampai selesai (lihat [Dividen Holder & Vesting](/id/protocol/dividends-and-vesting)).

---

## Satuan

Semua jumlah berupa `bigint` dalam satuan mentah:

- **Sisi native** (yang dibelanjakan saat membeli dan diterima saat menjual): wei 18 desimal di setiap jaringan. Di Arc ini adalah USDC native, jadi `parseEther('5')` berarti 5 USDC; SDK sendiri yang mengonversi ke USDC 6 desimal milik pool, dan jumlah di Arc harus berupa satuan dasar USDC utuh (kelipatan 10^12 wei).
- **Sisi token**: satuan mentah 18 desimal. Setiap token Goton punya supply tetap 1.000.000.000.

---

## Sumber & Versi

SDK berada di monorepo Goton di `packages/sdk`. ABI dan alamat kontraknya dijaga tetap sinkron dengan kontrak yang ter-deploy lewat tes otomatis, dan rilisnya dipublikasikan ke npm sebagai [`@goton/sdk`](https://www.npmjs.com/package/@goton/sdk).
