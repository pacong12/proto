# Audit Internal: GotonStockV4Factory (peluncuran berpasangan Stock Token)

- **Tanggal**: 2026-12-13 ET
- **Jenis**: audit internal, bukan audit pihak ketiga. Pemilik memutuskan audit internal cukup untuk
  fitur ini (2026-12-13).
- **Cakupan**: `contracts/src/chains/robinhood/GotonStockV4Factory.sol` (baru), dan interaksinya
  dengan `GotonV4Hook`, `GotonFeeSplitter`, `GotonV4Router`, `VestingVault` dan Stock Token Robinhood.
- **Desain**: [ADR 003](../ADR/003-stock-token-reserve-launches.md).

## Metode

1. **Tinjauan baris per baris.** Perbandingan dengan `GotonInPoolV4Factory`, yang sudah berjalan di
   Arc dan Elysium. Perbedaannya hanya empat:
   - aset quote per launch (daftar yang disetujui owner);
   - prebuy ERC-20 lewat `transferFrom`;
   - launch fee ETH dibayar persis lewat `msg.value`;
   - tick awal disimpan per launch.
2. **Tes fork** terhadap Robinhood Chain mainnet, memakai token NVDA asli (`0xd0601CE1…9EEC`, beacon
   proxy) dan PoolManager Uniswap v4 asli. File: `test/robinhood/StockV4Launch.fork.t.sol`, 9 tes:
   - launch dan kunci supply;
   - beli dan jual lewat router dengan pajak dibayar dalam NVDA;
   - graduation di bond tick;
   - `collectFees` setelah `setQuote` mengubah tick;
   - simulasi issuer mem-pause NVDA;
   - aset tidak aktif, prebuy kurang, `msg.value` salah;
   - quote fee-on-transfer;
   - launch fee dalam ETH;
   - hak akses `setQuote`.
3. **Slither** dengan pengaturan CI (`--exclude-informational --exclude-low --fail-high`): 0 temuan
   setelah satu anotasi yang disengaja (lihat SF-03).
4. **Regresi**: seluruh suite Foundry (197 lulus, 8 fork dilewati tanpa RPC) dan gas snapshot (tidak
   berubah).

## Temuan

| ID    | Severity | Status                     | Judul                                                                |
| ----- | -------- | -------------------------- | -------------------------------------------------------------------- |
| SF-01 | Sedang   | Diperbaiki di factory baru | `collectFees` membaca `initialTick` saat ini, bukan tick saat launch |
| SF-02 | Sedang   | Diterima, didokumentasikan | Issuer Stock Token bisa pause, blokir, burn dan upgrade              |
| SF-03 | Info     | Disengaja                  | Slither `reentrancy-balance` pada cek prebuy                         |
| SF-04 | Rendah   | Didokumentasikan           | Daftar quote bisa diubah owner                                       |
| SF-05 | Info     | Perlu kerja integrasi      | Event `TokenLaunchedV4` punya field `quote` tambahan                 |

### SF-01: `collectFees` membaca tick saat ini (juga berlaku di Arc dan Elysium)

`GotonInPoolV4Factory._collectCallback` menghitung rentang posisi dari `initialTick` yang sedang
berlaku. Jika owner mengubah `initialTick` lewat `setLaunchParams`, rentang token lama tidak lagi
cocok. Uniswap v4 lalu menolak `modifyLiquidity` dengan delta 0 pada posisi kosong, sehingga fee LP
token lama tidak bisa ditarik lagi. Tidak ada dana yang hilang, tapi fee itu tertahan sampai tick
dikembalikan.

- **State saat ini**: tidak terdampak. `initialTick` di Arc (405400) dan Elysium (173200) masih nilai
  deploy, dicek on-chain 2026-12-13.
- **Factory baru**: menyimpan `initialTick` di setiap `Launch`. Tes
  `test_CollectFeesKeepsWorkingAfterQuoteRetune` membuktikannya.
- **Factory lama, operasional**: Safe jangan mengubah `initialTick` di Arc atau Elysium selama ada
  launch di sana.
- **Factory lama, kode**: perbaikan sumber ikut redeploy berikutnya, bersama GT-08.

### SF-02: kendali issuer atas Stock Token

Implementasi `Stock` punya:

- `pause` dan `unpause`;
- blocklist lewat registry;
- `adminBurn(from, amount)`;
- upgrade beacon untuk semua Stock Token sekaligus.

goton tidak bisa mencegah satu pun.

- **Pause**: swap, launch dan `flushTaxes` revert sampai issuer mengaktifkannya kembali. Tidak ada
  yang hilang; tes pause membuktikan perdagangan lanjut setelahnya.
- **Blokir atau burn terhadap PoolManager**: membekukan atau membuat insolven semua pool Stock Token
  v4 di chain itu, termasuk milik launchpad lain.
- **Upgrade dengan fee-on-transfer**:
  - launch baru ditolak oleh cek selisih saldo (`QuoteFeeOnTransfer`);
  - swap di pool lama gagal di settle Uniswap;
  - Safe menonaktifkan aset itu lewat `setQuote(..., false, ...)`.

"Likuiditas terkunci" untuk pool ini berarti terkunci dari goton dan creator, bukan dari issuer.
App wajib menuliskannya (ADR 003, Legal and product guardrails).

### SF-03: Slither `reentrancy-balance`

Saldo factory dibaca sebelum dan sesudah `transferFrom` untuk menolak token fee-on-transfer. Ini
memang tujuannya:

- `launchToken` dan `launchTokenWithVesting` dilindungi `nonReentrant`;
- setiap aliran masuk tambahan membuat selisih tidak sama dengan `prebuy`, lalu revert.

Diberi anotasi `slither-disable-next-line` beserta alasannya.

### SF-04: daftar quote bisa diubah owner

Seperti Pons V2, owner (Safe 2-of-3) menyetujui aset dan mengatur tick serta minimum prebuy per aset.
Perubahan hanya berlaku untuk launch baru. Pool yang sudah ada menyimpan bond tick-nya di hook dan
tick awalnya di factory.

Alamat aset wajib diambil dari daftar kanonik Robinhood (`api.robinhood.com/rhj/assets`), tidak
pernah dari input pengguna.

### SF-05: event berbeda dari factory in-pool

`TokenLaunchedV4` menambahkan `address quote`, sehingga signature event berbeda. Indexer API, ABI
package dan app harus memakai ABI factory ini. Tanpa itu, launch dari factory ini tidak akan
terindeks.

## Hal yang dicek dan aman

- **Prebuy**:
  - ditarik sebelum token dibuat;
  - seluruh launch revert jika satu langkah gagal;
  - factory tidak menyimpan sisa quote maupun token (diuji).
- **Launch fee**: `msg.value` harus sama persis dengan `launchFee`, jadi tidak ada ETH yang tertahan.
  Batas atasnya `maxLaunchFee`, immutable.
- **Dev buy**: dibatasi `maxDevBuyBps`, maksimal 10% (`MAX_DEV_BUY_BPS`).
- **Pajak**: maksimal 10% per sisi; split harus berjumlah 100%. Logikanya identik dengan factory
  in-pool.
- **Hook**: menyimpan quote per pool, jadi satu hook melayani semua aset tanpa perubahan kode. Hook
  baru harus di-deploy khusus untuk factory ini, karena `setFactory` hanya bisa dipanggil sekali.
- **Multiplier ERC-8056** (dividen, split): saldo mentah tidak berubah, jadi matematika pool tidak
  terpengaruh.

## Belum termasuk (fase berikutnya)

- Skrip deploy: hook dengan alamat yang ditambang sesuai flag, factory, `setQuote` per aset, dan
  transfer owner ke Safe.
- Integrasi API, ABI, indexer dan app: halaman create dengan pilihan aset, approve ERC-20, harga USD
  dari feed Chainlink beserta `oraclePaused()`, dan label risiko issuer.
- Pembatasan geografis (AS, Kanada, Inggris, Swiss, negara tersanksi).
- **Opini hukum** (ADR 003, Open questions 1). Audit internal tidak menjawab pertanyaan sekuritas.
