# Audit Keamanan & Deployment Elysium (Chain ID: 99901)

- **Tanggal**: 2026-12-03
- **Jenis**: audit internal (bukan audit pihak ketiga)
- **Commit kode**: `main` setelah #296 dan #297 (`dbdc196`)
- **Deployment yang diperiksa**: Elysium mainnet, chain ID 99901, RPC `https://rpc.elysium.kinetiq.xyz`

## 1. Ringkasan Eksekutif

Elysium (Kinetiq) adalah L2 Arbitrum Orbit yang settle ke HyperEVM, dengan gas native HYPE (18
desimal). Goton memakai model Arc di sini: tidak ada bonding curve, token langsung diluncurkan ke
pool Uniswap v4 yang likuiditasnya terkunci, dengan quote **native HYPE** (`currency0 = address(0)`).

Logika peluncuran ada di `GotonInPoolV4Factory` (dipakai bersama Arc); `LaunchpadV2FactoryElysium`
hanya mengisi parameter chain. Yang baru di Elysium adalah kombinasi factory in-pool dengan quote
native. Hook, splitter, router dan limit order sudah memproses quote native di pool v4 Robinhood
Chain di produksi.

**Kesimpulan**: tidak ditemukan bug di kode kontrak yang bisa mencuri dana atau membuka likuiditas
terkunci. Deployment mainnet terhubung dengan benar dan bekerja dari launch sampai collect fee (diuji
di fork mainnet terhadap kontrak yang sudah live). Risiko utama ada di **operasional**: semua kunci
admin adalah EOA, dan tidak ada satu pun kontrak Goton yang terverifikasi di explorer. Keduanya
sebaiknya dibereskan sebelum Elysium dibuka di produksi; karena belum ada token yang diluncurkan
(`getLaunchCount() = 0`), sekarang adalah waktu termurah untuk memperbaikinya.

| Parameter          | Nilai on-chain                   | Sesuai rencana |
| :----------------- | :------------------------------- | :------------- |
| Opening tick       | 173200 (~30,09 HYPE FDV)         | Ya             |
| Bond tick          | 144200 (~546,7 HYPE FDV)         | Ya             |
| Minimum prebuy     | 0,05 HYPE                        | Ya             |
| Maksimum dev buy   | 500 bps (5% supply)              | Ya             |
| Protocol cut pajak | 2000 bps (20%), sama dengan docs | Ya             |
| Launch fee         | 0 (batas kontrak 1 HYPE)         | Ya             |
| Fee pool v4        | 1%, tick spacing 200             | Ya             |
| Jumlah launch      | 0                                | -              |

## 2. Matriks Temuan

| ID     | Severity      | Komponen                            | Judul                                                          | Status            |
| :----- | :------------ | :---------------------------------- | :------------------------------------------------------------- | :---------------- |
| ELY-01 | High          | Deployment (owner, hook deployer)   | Semua kunci admin adalah EOA; pengaman `OWNER_SAFE` terlewati  | Menunggu redeploy |
| ELY-02 | Medium        | Deployment (explorer)               | Tidak ada kontrak Goton yang terverifikasi di Elysium Explorer | Menunggu redeploy |
| ELY-03 | Medium        | CI                                  | Test Elysium tidak pernah jalan di CI (fork test di-skip)      | Diperbaiki        |
| ELY-04 | Low           | `GotonV4Hook.pause()` (semua chain) | Pause swap 3 hari bisa diperbarui terus oleh deployer          | Diperbaiki        |
| ELY-05 | Low           | Deployment (guardian)               | Guardian darurat belum diset di factory maupun hook            | Menunggu redeploy |
| ELY-06 | Low           | Infrastruktur (RPC)                 | Produksi memakai RPC publik bersama                            | Dimitigasi        |
| ELY-07 | Informational | `setLaunchParams` (semua chain)     | `minPrebuy` tidak punya batas atas                             | Diterima          |
| ELY-08 | Informational | Verifikasi                          | Bytecode live dikompilasi sebelum relisensi BUSL-1.1           | Diterima          |

## 3. Analisis Temuan

### ELY-01: Semua Kunci Admin adalah EOA; Pengaman `OWNER_SAFE` Terlewati [High]

- **Lokasi**: `contracts/script/elysium/DeployElysium.s.sol`, state on-chain.
- **Temuan**:
  - `owner()` factory, `owner()` buyback dan `owner()` vesting vault adalah
    `0x555C0456641d5ff4Fb47E24D6472b4a16aC1b0c2`, yang tidak punya bytecode (EOA). Alamat yang sama
    adalah `protocolFeeRecipient` dan `liquidityVault`.
  - `deployer()` hook adalah `0xd84cb5661e38bf33f72cb5178e84a7a6f6d18b87`, juga EOA. Field ini
    `immutable`: tidak bisa dipindah ke Safe.
  - Script deploy menolak mainnet tanpa `OWNER_SAFE` kecuali `ALLOW_EOA_OWNER=true`, tetapi hanya
    memeriksa bahwa alamatnya diisi, bukan bahwa alamat itu kontrak. `OWNER_SAFE` diisi EOA, sehingga
    pengaman ini tidak berfungsi.
- **Dampak jika kunci bocor**:
  - Owner factory: mengubah penerima fee untuk launch berikutnya, menaikkan launch fee sampai 1 HYPE,
    menghentikan launch baru, atau mengisi `minPrebuy` yang mustahil (lihat ELY-07). Token yang
    sudah diluncurkan tidak terpengaruh: splitter-nya menyimpan penerima saat launch.
  - Deployer hook: membekukan swap di **semua** pool Goton Elysium, berulang kali (lihat ELY-04).
  - Tidak ada jalur untuk menarik likuiditas terkunci atau dana pengguna.
- **Rekomendasi**:
  1. Pindahkan ownership factory, buyback dan vesting vault ke Safe multisig (`transferOwnership`
     lalu `acceptOwnership` dari Safe).
  2. Karena deployer hook immutable dan belum ada launch, pertimbangkan deploy ulang hook dan
     factory dengan Safe sebagai `_deployer` (wiring `setFactory` dikirim dari Safe), lalu perbarui
     alamat default di `packages/shared-types/src/chains/elysium.ts` dan `.env` VPS.
  3. Perketat script: tolak `OWNER_SAFE` yang `code.length == 0` di mainnet.

### ELY-02: Tidak Ada Kontrak Goton yang Terverifikasi di Explorer [Medium]

- **Temuan**: API explorer (`/explorer/api?module=contract&action=getsourcecode`) melaporkan "Contract
  source code not verified" untuk factory, hook, router, buyback, limit orders, team splitter
  factory, vesting vault dan splitter deployer. PoolManager dan PositionManager Uniswap terverifikasi
  (solc 0.8.26).
- **Dampak**: pengguna, agregator dan DEX Screener tidak bisa membuktikan bahwa bytecode live sesuai
  source publik di `Goton-Labs/launchpad`; jaminan yang diiklankan (likuiditas terkunci, pajak tetap)
  tidak bisa diperiksa pihak luar.
- **Rekomendasi**: verifikasi kedelapan kontrak lewat Blockscout
  (`forge verify-contract --verifier blockscout --verifier-url https://elysium.kinetiq.xyz/explorer/api`)
  atau Sourcify, dari commit yang dipakai saat deploy (lihat ELY-08).

### ELY-03: Test Elysium Tidak Pernah Jalan di CI [Medium]

- **Temuan**: satu-satunya test factory Elysium adalah `ElysiumV4Launch.fork.t.sol`, yang di-skip
  tanpa `ELYSIUM_RPC_URL`. CI tidak mengisi variabel itu (begitu juga `ARC_RPC_URL` dan
  `ROBINHOOD_RPC_URL`), sehingga log CI hanya berisi `[SKIP]`. Tidak ada test non-fork untuk jalur
  quote native di `GotonInPoolV4Factory`.
- **Yang dilakukan dalam audit ini**:
  - Menjalankan keenam fork test terhadap mainnet: semua lulus.
  - Menambah `ElysiumDeployed.fork.t.sol`, yang menguji **kontrak live** (bukan salinan baru):
    wiring, launch, beli dan jual lewat router, graduation di bond tick, collect fee, dan launch
    dengan vesting. Ketiga test lulus.
- **Rekomendasi**: isi `ELYSIUM_RPC_URL` (dan RPC chain lain) di workflow test kontrak, atau jalankan
  fork test di job terjadwal agar kegagalan RPC publik tidak memblokir PR.

### ELY-04: Pause Swap 3 Hari Bisa Diperbarui Terus [Low]

- **Lokasi**: `contracts/src/core/GotonV4Hook.sol`, `pause()`.
- **Temuan**: setiap panggilan mengisi `pausedUntil = block.timestamp + PAUSE_MAX` tanpa cooldown,
  jadi deployer atau guardian bisa memperpanjang pause tanpa batas. README publik menyebut setiap pause
  berakhir setelah 3 hari; itu benar per panggilan, tetapi tidak membatasi pause berturut-turut.
- **Dampak**: berlaku di semua chain. Pembekuan perdagangan berkepanjangan bila kunci deployer bocor
  atau disalahgunakan (lihat ELY-01).
- **Rekomendasi**: di versi hook berikutnya, tambahkan jeda wajib antar pause (misalnya pause baru
  hanya boleh setelah `pausedUntil + PAUSE_MAX`); sampai saat itu, tulis di docs bahwa pause bisa
  diperpanjang oleh pemegang kunci.

### ELY-05: Guardian Darurat Belum Diset [Low]

- **Temuan**: `guardian()` hook adalah `address(0)`, dan `EMERGENCY_GUARDIAN` tidak diisi saat deploy.
- **Dampak**: respons insiden bergantung pada satu EOA yang harus tersedia saat itu juga.
- **Rekomendasi**: set guardian ke Safe atau ke kunci operasional yang terpisah dan terdokumentasi.

### ELY-06: Produksi Memakai RPC Publik Bersama [Low]

- **Temuan**: `.env` VPS dan default kode memakai `https://rpc.elysium.kinetiq.xyz`. Selama audit,
  RPC ini sesekali menolak koneksi dan halaman explorer mengembalikan HTTP 429.
- **Dampak**: indexer, keeper limit order dan frontoffice bisa tertinggal atau gagal saat RPC
  dibatasi.
- **Rekomendasi**: pakai endpoint provider untuk `ELYSIUM_RPC_URL` di produksi, sesuai catatan di
  `.env.example`.

### ELY-07: `minPrebuy` Tanpa Batas Atas [Informational]

- **Lokasi**: `GotonInPoolV4Factory.setLaunchParams`.
- **Temuan**: owner bisa mengisi `minPrebuy` berapa pun, yang efektif menghentikan launch baru. Tidak
  memengaruhi token yang sudah ada. Sama di Arc. Diterima sebagai kuasa admin; risikonya mengikuti
  ELY-01.

### ELY-08: Bytecode Live Dikompilasi Sebelum Relisensi BUSL-1.1 [Informational]

- **Temuan**: kontrak di-deploy sebelum header SPDX diganti ke BUSL-1.1. SPDX masuk ke hash metadata,
  jadi verifikasi dari `main` hanya menghasilkan partial match. Logika tidak berubah.
- **Rekomendasi**: verifikasi dari commit deploy untuk full match, atau terima partial match dan
  catat commit-nya.

## 4. Pemeriksaan yang Lulus

- **Wiring on-chain**: `factory.hook()` dan `hook.factory()` saling menunjuk; keduanya memakai
  PoolManager `0xE2e105d3F7209A9DA11f83cCf3E7398a753823F1`; `factory.buybackVault()` adalah buyback;
  `buyback.hook()` dan `limitOrders.hook()` menunjuk hook; `limitOrders.router()` menunjuk router;
  vesting vault mengenali factory sebagai launcher.
- **PoolManager asli**: terverifikasi di explorer sebagai `PoolManager` (solc 0.8.26), sesuai
  Uniswap v4.
- **Jalur quote native di factory**: `prebuyWei % nativeScale` selalu 0 untuk `nativeScale = 1`;
  `msg.value - launchFee` habis dipakai prebuy, tanpa sisa yang perlu dikembalikan; settle native lewat
  `settle{value:}`; prebuy yang tidak habis terswap membuat `unlock` revert (tidak ada dana tertahan);
  fee LP sisi quote dikirim langsung ke splitter, sisi token dibakar.
- **Waktu di Arbitrum Orbit**: `block.number` di Orbit mengikuti parent chain, tetapi anti-snipe,
  oracle TWAP dan pause di hook memakai `block.timestamp`. Anti-snipe 3 detik setara ~30 blok
  Elysium (100 ms).
- **Prebuy creator bebas pajak anti-snipe**: `_taxBps` melewati pajak snipe 99% untuk swap dari
  factory; prebuy tetap membayar pajak beli token itu.
- **Konsistensi frontend dan docs**: protocol cut 20%, parameter tick dan prebuy di
  `packages/shared-types` dan `packages/math-sdk` sama dengan nilai on-chain.
- **Test**: 6 fork test (kontrak baru dari source) dan 3 fork test (kontrak live) lulus terhadap
  Elysium mainnet.

## 5. Di Luar Cakupan

- Audit pihak ketiga, verifikasi formal, dan fuzzing khusus Elysium.
- Keamanan chain Elysium sendiri (sequencer, bridge ke HyperEVM, finalitas).
- `GotonLimitOrders` dan team splitter factory di luar wiring-nya: kode yang sama sudah berjalan di
  Robinhood Chain dan Arc.
- Konfigurasi build frontoffice di Cloudflare: alamat Elysium kini punya default di kode (#303).

## 6. Status Perbaikan

Diperbarui 2026-12-03, setelah audit.

| ID     | Perbaikan                                                                                                                                                                                                                                                     | Yang masih dibutuhkan                                                                                                         |
| :----- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :---------------------------------------------------------------------------------------------------------------------------- |
| ELY-01 | Ketiga deploy script (Elysium, Arc, Robinhood) menolak `OWNER_SAFE` yang bukan kontrak di mainnet. `DeployElysium` menjadikan Safe sebagai admin hook (pause, guardian, `setFactory`); launch gagal sampai Safe memanggil `hook.setFactory(factory)`.         | Alamat Safe dan deploy ulang Elysium sebelum launch pertama.                                                                  |
| ELY-02 | `contracts/scripts/verify-elysium.sh` memverifikasi seluruh stack di Blockscout tanpa API key, dengan argumen konstruktor dari transaksi pembuatan. Ikut diekspor ke repo publik.                                                                             | Dijalankan dari commit deploy setelah redeploy.                                                                               |
| ELY-03 | CI mengisi `ELYSIUM_RPC_URL`, sehingga `ElysiumV4Launch.fork.t.sol` dan `ElysiumDeployed.fork.t.sol` berjalan di setiap PR. Jeda pause hook diuji tanpa fork di `GotonV4HookPause.t.sol`.                                                                     | Alamat di `ElysiumDeployed.fork.t.sol` diperbarui setelah redeploy.                                                           |
| ELY-04 | `GotonV4Hook.pause()` menolak pause baru sampai `PAUSE_COOLDOWN` (3 hari) setelah akhir terjadwal pause sebelumnya; unpause lebih awal tidak mereset jeda. Swap paling lama terhenti 3 hari dari setiap 6 hari. Berlaku untuk hook yang di-deploy berikutnya. | Hook Robinhood dan Arc yang sudah live tetap memakai versi lama.                                                              |
| ELY-05 | `DeployElysium` mengeset `EMERGENCY_GUARDIAN` di factory dan di hook (lewat Safe bila Safe adalah admin hook).                                                                                                                                                | `EMERGENCY_GUARDIAN` diisi saat redeploy.                                                                                     |
| ELY-06 | Mainnet kini fail-over ke endpoint publik kedua tanpa API key (PublicNode, `elysium-rpc.publicnode.com`), diuji melayani `eth_getLogs` 9.000 blok. dRPC gratis tidak dipakai: `eth_getLogs` dibatasi 100 blok.                                                | Endpoint provider (Alchemy, yang direkomendasikan Kinetiq, atau QuickNode) untuk `ELYSIUM_RPC_URL` saat trafik produksi naik. |
