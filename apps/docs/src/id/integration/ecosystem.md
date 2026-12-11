# Ekosistem & Listing

goton adalah proyek independen. goton berjalan di jaringan publik yang permissionless dan memakai infrastruktur publik; tidak satu pun layanan di bawah ini adalah mitra, sponsor, atau pendukung goton, dan goton tidak berafiliasi dengan Robinhood, Circle, Kinetiq, maupun Uniswap Labs. Listing atau penyebutan oleh pihak ketiga bukan dukungan, dan tidak ada isi halaman ini yang merupakan nasihat investasi.

Halaman ini memuat tempat goton dan kontraknya bisa dicek di luar goton.fun.

## Jaringan

| Jaringan        | Chain ID | Yang berjalan di sana                                                                         |
| --------------- | -------- | --------------------------------------------------------------------------------------------- |
| Robinhood Chain | 4663     | Launch dengan bonding curve yang graduate ke pool Uniswap v4 terkunci, berpasangan dengan ETH |
| Arc             | 5042     | Launch langsung ke pool Uniswap v4 terkunci, berpasangan dengan USDC                          |
| Elysium         | 99901    | Launch langsung ke pool Uniswap v4 terkunci, berpasangan dengan HYPE                          |

Lihat [Konfigurasi Jaringan](/id/integration/network) untuk menambahkannya ke wallet.

## Uniswap v4

- Setiap token goton diperdagangkan di pool [Uniswap v4](https://docs.uniswap.org/contracts/v4/overview) yang memakai hook milik goton (GotonV4Hook) untuk pajak creator yang ditetapkan saat launch, perlindungan anti-snipe, dan pembagian fee. Likuiditas pool dikunci permanen.
- Halaman [Swap](https://goton.fun/swap) meneruskan swap token lain lewat Uniswap Trading API; setiap transaksi ditandatangani oleh wallet Anda sendiri.

## Verifikasi kontrak

- Semua kontrak goton terverifikasi di [Sourcify](https://sourcify.dev) (exact match) dan bisa dibaca di block explorer, misalnya [Robinhood Chain](https://robinhoodchain.blockscout.com) dan [Arc](https://explorer.arc.io). Alamatnya ada di [Kontrak Pintar Terverifikasi](/id/integration/contracts).
- Kode sumbernya publik di [Goton-Labs/launchpad](https://github.com/Goton-Labs/launchpad).

## Data pasar

- Pool di ketiga jaringan dilacak oleh GeckoTerminal; lihat [Public API](/id/integration/api) untuk link dan alamat $GOTON resmi.

## Data keamanan token

- [GoPlus Security](https://gopluslabs.io) mencakup Robinhood Chain dan Arc. Pajak token di goton dipungut oleh hook v4, bukan oleh kontrak token, sehingga scanner yang hanya membaca kontrak token bisa menampilkan pajak beli dan jual kosong. Pajak yang ditetapkan saat launch ditampilkan di halaman setiap token di goton.fun.

## Direktori

- [HoodL2](https://hood.link/goton), direktori ekosistem Robinhood Chain.
- [HEY Research Lab](https://heyresearch.xyz/project/goton): goton berstatus Verified Builder, berdasarkan bukti publik bahwa goton terus merilis.

## Alat developer

- [SDK TypeScript](/id/integration/sdk), diterbitkan di npm sebagai [@goton/sdk](https://www.npmjs.com/package/@goton/sdk).
- [Public API](/id/integration/api) dan [panduan untuk AI agent](/id/integration/agents).

## Stock Tokens

Robinhood Stock Tokens di Robinhood Chain adalah surat utang yang ditokenisasi (tokenised debt securities) yang diterbitkan Robinhood Assets (Jersey) Limited, dengan aturan kelayakan sendiri; tidak ditawarkan kepada warga AS. goton tidak menerbitkan, mencantumkan, atau memasangkan Stock Tokens, dan token yang diluncurkan di goton bukan Stock Tokens serta tidak memberi hak atas saham apa pun.
