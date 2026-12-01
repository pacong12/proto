# Cara Meluncurkan Token

Membuat token sendiri di Goton dapat diselesaikan dalam waktu kurang dari dua menit tanpa memerlukan keahlian coding atau pemrograman blockchain.

---

## Panduan Langkah Demi Langkah

### 1. Hubungkan Dompet Anda

Kunjungi [%APP_HOST%](%APP_URL%) dan klik **Connect Wallet** di bilah navigasi atas. Pastikan dompet terhubung ke **Robinhood Chain** atau **Arc Network**.

### 2. Buka Halaman Create

Klik menu **Create** atau navigasikan langsung ke `/launchpad/create`.

### 3. Lengkapi Informasi Token

Masukkan data esensial untuk token Anda:

- **Nama Token**: Nama lengkap token (contoh: `Robin Gold`).
- **Simbol Ticker**: 3 sampai 6 huruf kapital (contoh: `GOLD`).
- **Deskripsi**: Penjelasan singkat tentang visi, komunitas, atau tujuan token Anda.
- **Logo Token**: Unggah file gambar (PNG, JPG, SVG, atau WebP). Sistem secara otomatis mengompres gambar dan menyematkannya ke IPFS.

### 4. Tautan Media Sosial (Opsional)

Sertakan tautan resmi agar para trader dapat memverifikasi komunitas Anda:

- URL Situs Web
- Akun resmi X (Twitter)
- Tautan grup Telegram komunitas

### 5. Pembelian Awal / Developer Buy (Opsional)

Jika Anda ingin memiliki alokasi awal sebagai kreator pada harga terendah peluncuran, masukkan nominal pembelian yang diinginkan (ETH di Robinhood Chain, USDC di Arc). Pembelian awal, bersama deskripsi tertulis, juga yang membuat peluncuran tampil di [Memestock](/id/protocol/social#memestock).

### 6. Konfirmasi & Peluncuran

Klik **Launch Token** dan konfirmasikan transaksi melalui dompet Web3 Anda:

- **Biaya Peluncuran**: Tetap sebesar `0.0005 ETH` di Robinhood Chain atau `Gratis (0 USDC)` di Arc Network (dengan pre-buy awal minimal 4.50 USDC).
- Setelah transaksi terkonfirmasi, token Anda langsung aktif dan dapat diperdagangkan seketika!

---

## Ketentuan Pasokan Token

Setiap token yang dibuat melalui Goton memiliki pasokan yang mutlak dan tidak dapat diubah:

- **Total Pasokan**: Tepat **1.000.000.000 token** (1 Miliar).
- **Desimal**: 18.
- **Tanpa Pencetakan Tambahan**: Tidak tersedia fungsi pencetakan token baru setelah peluncuran.
- **Tanpa Pembekuan**: Token tidak dapat dibekukan atau dimasukkan ke daftar hitam.

---

## Graduasi

- **Robinhood Chain**: token diperdagangkan di bonding curve-nya sampai curve mengumpulkan **4.2 ETH**. Curve lalu ditutup, dan ETH serta sisa tokennya dipindahkan ke pool Uniswap v4 yang likuiditasnya dikunci permanen. Graduasi tidak memerlukan izin: keeper Goton memicunya dalam sekitar 30 detik, dan jika ada yang bertransaksi lebih dulu, transaksinya yang memicu graduasi.
- **Arc Network**: tidak ada curve. Token diperdagangkan di pool Uniswap v4 terkunci sejak blok pertama.
- **Elysium** (segera hadir): model Arc dengan harga dalam HYPE native. Token diperdagangkan di pool Uniswap v4 terkunci sejak blok pertama, dengan market cap awal sekitar 30 HYPE; peluncuran membutuhkan pre-buy minimal 0.05 HYPE.

Setelah graduasi, token tetap diperdagangkan di halaman yang sama; aplikasi mengarahkan transaksi ke pool.
