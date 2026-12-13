# VPS Backend Deployment Guide

Workflow deployment otomatis untuk Backend API dan Redis ke server VPS (`.github/workflows/deploy-vps.yml`), identik dengan arsitektur project `course`.

## Cara Kerja

Deploy hanya berjalan untuk **rilis**. Saat rilis dibuat, `release.yml` memindahkan branch
`production` ke commit rilis lalu menjalankan workflow ini pada branch tersebut. Untuk deploy ulang
atau rollback, jalankan **Promote Release to Production** dengan tag rilis.

GitHub Actions akan:

1. Terhubung ke VPS melalui SSH (`appleboy/ssh-action`).
2. Masuk ke direktori aplikasi (`/var/www/proto`).
3. Menjalankan `git fetch origin production` lalu `git merge --ff-only` (lewat deploy key read-only
   `github.com-goton`; perubahan lokal tidak dihapus, histori yang bercabang menghentikan deploy).
4. Membangun ulang container `api` saja dengan `docker compose up -d --build --no-deps api` (Redis tidak ikut restart).
5. Melakukan health check (`http://127.0.0.1:3011/health`).

Hardening server (SSH, firewall, fail2ban, update otomatis): lihat `docs/VPS_SECURITY.md`.

---

## Setup Awal di Server VPS

Jalankan perintah ini sekali saja di terminal VPS Anda:

```bash
# 1. Buat deploy key read-only (repo private), lalu clone lewat SSH (sebagai user deploy)
ssh-keygen -t ed25519 -N "" -C "goton-vps-read-only" -f ~/.ssh/github_goton_ro
cat >> ~/.ssh/config << 'CFG'
Host github.com-goton
    HostName github.com
    User git
    IdentityFile ~/.ssh/github_goton_ro
    IdentitiesOnly yes
CFG
# Daftarkan ~/.ssh/github_goton_ro.pub di GitHub: Settings -> Deploy keys, JANGAN centang
# "Allow write access". Lalu:
mkdir -p /var/www/proto
cd /var/www/proto
git clone git@github.com-goton:pacong12/proto.git .

# 2. Siapkan file .env untuk backend di VPS
cat << 'EOF' > .env
PORT=3001
NODE_ENV=production
CORS_ALLOWED_ORIGINS=https://goton.fun,https://docs.goton.fun

# Kunci untuk autentikasi live dashboard /devops
DEVOPS_AUTH_TOKEN=ganti_dengan_token_rahasia_anda

# Oracle CoinGecko untuk konversi harga live
PRICE_FEED_MODE=coingecko
COINGECKO_API_KEY=CG-kunci-api-anda

# Robinhood Chain Mainnet
ROBINHOOD_RPC_URL=https://rpc.mainnet.chain.robinhood.com
CHAIN_ID=4663
EOF

# 3. Jalankan container pertama kali
docker compose up -d --build redis api
```

### Memulihkan trade yang terlewat indexer

Token yang tercatat setelah indexer melewati trade pertamanya (misalnya ditemukan saat halaman
token dibuka) kehilangan riwayat trade awalnya. API sekarang mengisinya otomatis untuk token baru;
untuk data lama, jalankan sekali:

```bash
H=$(docker exec proto-api sh -c 'wget -qO- http://127.0.0.1:3001/dex/latest-block?chain=robinhood' \
  | sed 's/.*"block":\([0-9]*\).*/\1/')
docker exec proto-api bun run scripts/backfill-tokens.ts --chain robinhood \
  --from $((H - 4000000)) --trades-only
```

Trade disimpan dengan id `txHash-logIndex`, jadi menjalankan ulang aman.

---

## Backup off-site ke Cloudflare R2 (GT-05)

API menulis backup harian `VACUUM INTO` ke `/app/data/backups` (7 terakhir). Dengan variabel di
bawah, setiap backup juga dienkripsi AES-256-GCM di VPS lalu diunggah ke R2. Tanpa variabel ini,
log API mencatat peringatan `off-site backup not configured`.

1. Cloudflare > R2: buat bucket privat `goton-backups`. Di **Settings > Object lifecycle rules**,
   tambahkan aturan hapus objek setelah 30 hari.
2. R2 > Manage API tokens: buat token **Object Read & Write** khusus bucket itu. Catat Access Key
   ID, Secret Access Key, dan endpoint `https://<account-id>.r2.cloudflarestorage.com`.
3. Buat kunci enkripsi sekali dan simpan juga di password manager tim. Tanpa kunci ini backup
   tidak bisa dibuka:

```bash
openssl rand -hex 32
```

4. Tambahkan ke `.env` di VPS (atau sebagai Docker secret lewat `*_FILE`), lalu restart API:

```bash
BACKUP_S3_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com
BACKUP_S3_BUCKET=goton-backups
BACKUP_S3_ACCESS_KEY_ID=...
BACKUP_S3_SECRET_ACCESS_KEY=...
BACKUP_ENCRYPTION_KEY=<64 karakter hex>
```

5. Setelah backup pertama (24 jam setelah start), log memuat `off-site backup uploaded as
proto/...sqlite.enc`.

**Uji restore setiap bulan** di mesin lain, jangan di VPS produksi:

```bash
bun run --env-file=.env scripts/restore-backup.ts proto/<nama objek>.sqlite.enc ./restored.sqlite
sqlite3 ./restored.sqlite "PRAGMA quick_check; SELECT COUNT(*) FROM tokens;"
```

Untuk pemulihan sungguhan: hentikan API, ganti `/app/data/proto.sqlite` dengan file hasil restore
(hapus `-wal` dan `-shm` lama), lalu start API. Data yang lebih baru dari backup di-index ulang dari
chain; komentar dan data sosial setelah backup hilang.

## GitHub Secrets yang Digunakan

Pastikan secrets berikut telah diisi di **GitHub Repository** -> **Settings** -> **Secrets and variables** -> **Actions**:

| Secret Name                 | Default Value / Deskripsi           | Wajib?                                 |
| --------------------------- | ----------------------------------- | -------------------------------------- |
| `VPS_HOST`                  | IP atau hostname VPS                | **WAJIB** (deploy di-skip jika kosong) |
| `VPS_USER`                  | `deploy` (user dengan akses docker) | Opsional (default `deploy`)            |
| `VPS_SSH_KEY` atau `DEPLOY` | Private SSH Key untuk login ke VPS  | **WAJIB**                              |
| `VPS_PORT`                  | `22`                                | Opsional (default `22`)                |
| `VPS_APP_DIR`               | `/var/www/proto`                    | Opsional (default `/var/www/proto`)    |

_Catatan: Jika secret `VPS_SSH_KEY` dan `DEPLOY` belum diisi, workflow akan otomatis di-skip secara aman tanpa menyebabkan build merah._
