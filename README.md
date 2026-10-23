# RuteKunjungan

Aplikasi web optimasi rute kunjungan lapangan untuk UMKM jasa rumahan menggunakan algoritma **Ant Colony Optimization (ACO)**.

## Tech Stack

- **Framework**: Next.js 16 (App Router)
- **UI**: Tailwind CSS + shadcn/ui
- **Maps**: React-Leaflet + OpenStreetMap
- **Routing Engine**: OSRM (self-hosted via Docker)
- **Geocoding**: Nominatim
- **Database**: PostgreSQL (Supabase) + Prisma ORM
- **Auth**: Supabase Auth
- **Deployment**: Vercel (app) + Tencent Cloud Lighthouse (OSRM via Cloudflare Tunnel)

## Prerequisites

- **Node.js** 24.22.1 (sesuai `.nvmrc`; minimal patch aman per [Node.js October 2026 Security Releases](https://nodejs.org/en/blog/vulnerability/october-2026-security-releases)) — install dengan `nvm install && nvm use`
- **pnpm** 9.15.9 — install dengan `npm install -g pnpm@9.15.9`
- **Docker Desktop** — untuk menjalankan OSRM secara lokal. Pada Windows/WSL, aktifkan **WSL Integration** untuk distribusi Linux yang digunakan melalui **Settings → Resources → WSL Integration**, lalu jalankan perintah Docker dari terminal WSL.
- **Supabase account** (free tier) — untuk database dan authentication
- **Supabase project** — buat satu di [supabase.com](https://supabase.com)
- **Akses sebagai invited collaborator** ke repository GitHub ini (private repo)

## Clone Repo

Karena repo ini bersifat **private**, kamu harus diundang sebagai **invited collaborator**. Gunakan clone via SSH:

```bash
git clone git@github.com:fauzanharsya/rute-kunjungan.git
cd rute-kunjungan
```

## Setup

### 1. Install dependencies

```bash
pnpm install --frozen-lockfile
```

### 2. Konfigurasi environment variables

Ada dua file environment yang diperlukan. Gunakan `.env.example` sebagai referensi, tetapi buat setiap file hanya dengan key yang ditunjukkan di bawah agar key kosong tidak saling override. **Jangan pernah commit `.env` atau `.env.local`** — keduanya sudah masuk `.gitignore`.

#### a. Root `.env` (dibaca Prisma CLI)

Isi `.env` di root project hanya dengan `DATABASE_URL` dan `DIRECT_URL`. Prisma CLI project ini membaca `.env`, bukan `.env.local`.

```env
DATABASE_URL=<SUPABASE_POOLER_CONNECTION_STRING>
DIRECT_URL=<SUPABASE_DIRECT_CONNECTION_STRING>
```

#### b. `.env.local` (dibaca Next.js runtime)

Isi `.env.local` hanya dengan Supabase public/auth keys serta URL OSRM dan Nominatim:

```env
NEXT_PUBLIC_SUPABASE_URL=<SUPABASE_PROJECT_URL>
NEXT_PUBLIC_SUPABASE_ANON_KEY=<SUPABASE_ANON_KEY>
SUPABASE_SERVICE_ROLE_KEY=<SUPABASE_SERVICE_ROLE_KEY>
OSRM_BASE_URL=http://localhost:5000
NOMINATIM_BASE_URL=https://nominatim.openstreetmap.org
```

Detail cara mendapatkan kredensial dari Supabase dashboard ada di bagian [_Kredensial Supabase_](#kredensial-supabase) di bawah.

Minta nilai shared development environment kepada pemilik project melalui password manager atau kanal privat. Jangan mengirim secret melalui repository, issue, atau release asset.

> **Catatan**: `SUPABASE_SERVICE_ROLE_KEY` melewati Row Level Security — hanya gunakan di server-side (API routes). Jangan pernah ekspos ke browser.

### 3. Setup database (Prisma + Supabase)

Project ini menggunakan **shared Supabase dev project**. Tidak perlu bikin database lokal. Jalankan perintah berikut dalam urutan ini:

```bash
pnpm prisma generate
pnpm prisma migrate status
```

Jika `migrate status` menunjukkan migrations belum diaplikasikan, jalankan:

```bash
pnpm prisma migrate deploy
```

Jangan gunakan `pnpm prisma migrate dev` untuk onboarding — perintah itu untuk development yang membuat migration baru, bukan untuk menerapkan migration yang sudah ada.

### 4. Jalankan OSRM (Docker)

OSRM menyediakan engine routing. Project ini sudah dikonfigurasi untuk **mengunduh dan memproses data Jabodetabek secara otomatis**.

```bash
docker compose up -d
```

Penjelasan detail ada di bagian [OSRM Lokal](#osrm-lokal).

### 5. Jalankan development server

```bash
pnpm dev
```

Buka [http://localhost:3000](http://localhost:3000).

---

## OSRM Lokal

### Data Jabodetabek (Otomatis)

`docker-compose.yml` di project ini sudah dikonfigurasi untuk:

1. Menjalankan service initializer `osm-data` untuk mengunduh PBF Jabodetabek dari GitHub Release (`jabodetabek.osm.pbf` — ±143 MiB) jika belum ada di `./osrm-data/`.
2. Memverifikasi **SHA-256 checksum** file PBF sebelum digunakan. Jika checksum tidak cocok, file akan diunduh ulang.
3. Menjalankan `osrm-extract`, `osrm-partition`, dan `osrm-customize` hanya jika output MLD (`*.osrm.partition` dan `*.osrm.cell_metrics`) belum ada.
4. Menjalankan OSRM routing server dengan algoritma **MLD (Multi-Level Dijkstra)**.

Total ruang disk yang diperlukan untuk PBF dan data terproses sekitar **±700 MiB**. Siapkan minimal 4 GB RAM; proses pertama biasanya memerlukan beberapa menit, tergantung koneksi dan perangkat.

### Perintah Docker

```bash
# Start OSRM di background
docker compose up -d

# Lihat log download dan preprocessing
docker compose logs -f osm-data osrm
```

Tunggu sampai muncul log **"running and waiting for requests"** sebelum menggunakan.

Service `osm-data` adalah initializer satu kali. Status `Exited (0)` setelah download/checksum selesai adalah kondisi normal; service `osrm` tetap berjalan untuk melayani request routing.

```bash
# Verifikasi OSRM sudah siap
curl "http://localhost:5000/route/v1/driving/106.8,-6.2;106.9,-6.3?overview=false"
```

Response yang diharapkan: JSON dengan `"code":"Ok"`.

```bash
# Stop OSRM (data tetap tersimpan di ./osrm-data/)
docker compose stop

# Hentikan dan hapus container (data tetap aman)
docker compose down
```

> **Data tetap persist** selama direktori `./osrm-data/` tidak dihapus. Hapus folder itu hanya jika ingin memaksa unduh dan preprocessing ulang dari awal.

### Keterbatasan Cakupan

Data yang diunduh hanya mencakup **Jabodetabek** (Jakarta, Bogor, Depok, Tangerang, Bekasi). Route lookup di luar area tersebut akan gagal. Untuk development dan demo kebutuhan project sudah mencukupi.

---

## Environment Variables — Penjelasan Split

Mengapa dipisah antara `.env` dan `.env.local`?

| File | Dibaca oleh | Isi |
|------|-------------|-----|
| `.env` | Prisma CLI dan Next.js runtime | `DATABASE_URL`, `DIRECT_URL` |
| `.env.local` | Next.js runtime (`next dev`, `next build`) | `NEXT_PUBLIC_*`, `SUPABASE_SERVICE_ROLE_KEY`, `OSRM_BASE_URL`, `NOMINATIM_BASE_URL`, `NOMINATIM_CONTACT_EMAIL` (opsional) |

Prisma CLI project ini membaca `.env`, bukan `.env.local`. Next.js membaca keduanya dan memprioritaskan `.env.local`; karena itu jangan menaruh key kosong atau duplikat yang berbeda di kedua file.

> Jika ada variabel baru yang ditambahkan, update juga `.env.example` dan dokumentasikan di sini. Jangan pernah commit secret yang sesungguhnya.

---

## Supabase Development

### Membuat Supabase project

1. Buka [supabase.com](https://supabase.com) dan login.
2. Klik **New project**, beri nama (contoh: `rutekunjungan-dev`), set database password, pilih region terdekat.
3. Tunggu provisioning (~1–2 menit).

### Kredensial Supabase

Dari Supabase dashboard, buka **Project Settings → API**:

| Variable | Lokasi |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | **Project Settings → API → Project URL** |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | **Project Settings → API → anon public** |
| `SUPABASE_SERVICE_ROLE_KEY` | **Project Settings → API → service_role secret** (rahasia!) |
| `DATABASE_URL` | **Project Settings → Database → Connection string → URI** (pilih **PgBouncer**, port `6543`) |
| `DIRECT_URL` | **Project Settings → Database → Connection string → URI** (pilih **Direct**, port `5432`) |

### Supabase Auth

1. Di dashboard Supabase, buka **Authentication → Providers**.
2. Pastikan **Email** auth sudah enabled (default).
3. Di **Authentication → URL Configuration → Redirect URLs**, tambahkan URL eksak berikut untuk development lokal:
   - `http://localhost:3000/auth/callback`
   - `http://localhost:3000/auth/callback/recovery`
4. Untuk production, tambahkan URL eksak yang sama menggunakan origin aplikasi production, misalnya:
   - `https://your-app.example.com/auth/callback`
   - `https://your-app.example.com/auth/callback/recovery`
5. Ganti hanya origin placeholder production dengan domain aplikasi yang sebenarnya. Jangan gunakan wildcard domain atau path yang luas untuk callback autentikasi.

---

## Nominatim — Catatan Penggunaan

Project ini menggunakan **public Nominatim instance** (`https://nominatim.openstreetmap.org`) untuk geocoding (forward & reverse).

- **Usage limits**: Public Nominatim membatasi penggunaan maksimal sekitar 1 request per detik per aplikasi. Untuk development ringan tidak masalah, tetapi jangan melakukan request massal atau autocomplete setiap ketikan.
- **Production**: Untuk production, pertimbangkan self-hosted Nominatim atau gunakan provider geocoding komersial.
- **User-Agent**: Pastikan aplikasi mengirim `User-Agent` yang sesuai agar request tidak diblokir.

---

## Scripts

| Script | Deskripsi |
|--------|-----------|
| `pnpm dev` | Start development server |
| `pnpm build` | Production build |
| `pnpm lint` | Run ESLint |
| `pnpm typecheck` | Run TypeScript type checking |
| `pnpm test` | Run tests (Node.js test runner) |
| `pnpm prisma` | Prisma CLI |

### Verification commands

Sebelum commit atau pull request, jalankan:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Pastikan semuanya lolos.

---

## Project Structure

```
app/
├── (auth)/              # Login, register
├── (main)/              # Main app shell
│   ├── beranda/         # Dashboard
│   ├── rute/            # Route optimization flow (5 steps)
│   ├── pelanggan/       # Customer CRUD
│   ├── riwayat/         # Route history
│   ├── profil/          # Profile & saved addresses
│   └── pengaturan/      # Vehicle & fuel settings
└── api/                 # API routes (auth, customers, routes, geocode, osrm, etc.)
```

### Ignored / Generated Files

File dan direktori berikut tidak perlu di-commit dan sudah masuk `.gitignore`:

| Path | Keterangan |
|------|------------|
| `node_modules/` | Dependency — dibuat ulang via `pnpm install` |
| `.next/` | Build output Next.js |
| `osrm-data/` | Data OSRM (PBF + hasil preprocessing) — dibuat ulang oleh Docker |
| `OSM map data/`, `*.osm.pbf` | File sumber OSM lokal — dataset runtime diunduh otomatis oleh Docker |
| `*.osrm`, `*.osrm.*` | Output routing OSRM — dihasilkan dari preprocessing |
| `.env`, `.env.local` | Environment variables — harus disuplai secara aman, jangan pernah di-commit |

---

## Troubleshooting

### `curl: (56) Connection reset by peer` atau OSRM tidak merespons

OSRM mungkin masih melakukan preprocessing. Cek log:

```bash
docker compose logs -f osm-data osrm
```

Tunggu sampai muncul **"running and waiting for requests"**. Proses extract-partition-customize untuk Jabodetabek memakan waktu beberapa menit.

### Port 5000 sudah dipakai

Ubah port mapping di `docker-compose.yml`:

```yaml
ports:
  - "5001:5000"
```

Lalu sesuaikan `OSRM_BASE_URL=http://localhost:5001` di `.env.local`.

### Docker WSL Integration error

Pastikan:
1. Docker Desktop → Settings → Resources → WSL Integration → nyalakan untuk distribusi Linux yang kamu pakai.
2. Kamu menjalankan Docker commands dari dalam WSL, bukan dari PowerShell/Cmd.
3. Restart Docker Desktop setelah mengubah setting WSL Integration.

### Route di luar area Jabodetabek gagal

Data OSRM hanya mencakup Jabodetabek. Route lookup untuk lokasi di luar area tersebut (misalnya Surabaya, Bali) akan menghasilkan error. Untuk development dan demo, gunakan koordinat dalam area Jabodetabek.

### `pnpm install` gagal atau versi pnpm tidak cocok

Pastikan versi pnpm tepat:

```bash
node --version   # harus 24.22.1
pnpm --version   # harus 9.15.9
```

Jika versi pnpm salah:

```bash
npm install -g pnpm@9.15.9
```

---

## License

MIT
