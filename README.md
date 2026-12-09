# Benteng Pintar 2.5D — Cloudflare Workers + D1 SQLite (GitHub Auto-Deploy)

Struktur proyek standar Cloudflare Workers + Static Assets + D1 SQLite yang siap di-deploy 100% lewat browser GitHub dan Cloudflare Dashboard (tanpa PowerShell / CLI).

## Struktur Folder
- `wrangler.toml` — Konfigurasi Worker, Static Assets (`./public`), dan D1 Binding (`DB`)
- `src/worker.js` — Backend API + D1 SQLite (Login, Skor, 395 Bank Soal, Role Admin, Pembayaran QRIS/GoPay)
- `public/` — Frontend game (`index.html`, `style.css`, `app.js`, `qris_pembayaran.jpg`)
- `db/schema_dan_seed_d1.sql` — 7 tabel SQLite + 395 Bank Soal (300 Matematika, 80 Figural, 15 Logika)

## Cara Deploy lewat Browser (Tanpa PowerShell)
1. **Buat D1 Database:** Cloudflare Dashboard → **Storage & Databases → D1 SQL Database → Create** (nama: `benteng-pintar-db`). Salin **Database ID** (UUID). Buka tab **Console**, tempel isi `db/schema_dan_seed_d1.sql`, klik **Execute**.
2. **Upload ke GitHub:** Ekstrak ZIP ini, lalu drag & drop seluruh isi folder (`wrangler.toml`, `package.json`, `src/`, `public/`, `db/`, `README.md`) ke repository GitHub baru lewat menu **Add file → Upload files**.
3. **Isi `database_id` di GitHub:** Klik file `wrangler.toml` di GitHub → klik ikon pensil (Edit) → ganti `GANTI_DENGAN_DATABASE_ID_D1_ANDA` dengan Database ID dari Langkah 1 → klik **Commit changes**.
4. **Hubungkan ke Cloudflare Workers:** Cloudflare Dashboard → **Compute (Workers) → Create → Import a repository** → pilih repo GitHub Anda → pastikan **Deploy command** adalah `npx wrangler deploy` (Build command kosongkan) → klik **Create and deploy**.
5. **Verifikasi:** Buka `https://benteng-pintar-25d.<subdomain>.workers.dev/api/health` untuk memastikan `"dbConnected": true`. Login Role Admin memakai tombol **👑 Admin** (PIN default: `1234`).
