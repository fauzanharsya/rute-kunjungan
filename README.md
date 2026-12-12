# RuteKunjungan

Aplikasi web optimasi rute kunjungan lapangan untuk UMKM jasa rumahan menggunakan algoritma **Ant Colony Optimization (ACO)**.

## Fitur

- **Mode tamu dan mode akun**: aplikasi bisa dipakai tanpa login (data tersimpan di perangkat). Login memakai email dan kata sandi atau akun Google, dan data tamu dapat diimpor ke akun.
- **Rute optimal dalam 5 langkah**: titik awal, pilih pelanggan, titik akhir, konfirmasi rencana, lalu hasil rute optimal dengan estimasi jarak, waktu, konsumsi BBM, dan biaya.
- **Pelanggan, alamat tersimpan, dan pengaturan kendaraan**: data master yang dipakai berulang saat membuat rencana.
- **Riwayat rute**: rencana yang sudah dioptimasi dapat dilihat kembali.
- **Navigasi Google Maps**: hasil rute dapat dibuka di Google Maps, per tujuan atau bertahap.
- **PWA**: aplikasi dapat dipasang di perangkat.

## Tech Stack

- **Framework**: Next.js 16 (App Router), React 19, TypeScript
- **UI**: Tailwind CSS + shadcn/ui
- **Maps**: React-Leaflet + OpenStreetMap
- **Routing Engine**: OSRM (self-hosted via Docker)
- **Geocoding**: Nominatim
- **Database**: PostgreSQL (Supabase) + Prisma ORM
- **Auth**: Supabase Auth (email dan Google OAuth) dengan mode tamu
- **Email transaksional**: Brevo SMTP (production)
- **Testing**: Node.js test runner + tsx
- **Deployment**: Vercel (app) + Tencent Cloud Lighthouse (OSRM via Cloudflare Tunnel)

## Prerequisites

- **Node.js** 24.22.1 (sesuai `.nvmrc`; minimal patch aman per [Node.js October 2026 Security Releases](https://nodejs.org/en/blog/vulnerability/october-2026-security-releases)) — install dengan `nvm install && nvm use`
- **pnpm** 9.15.9 — install dengan `npm install -g pnpm@9.15.9`
- **Docker Desktop** — untuk menjalankan OSRM secara lokal. Pada Windows/WSL, aktifkan **WSL Integration** untuk distribusi Linux yang digunakan melalui **Settings → Resources → WSL Integration**, lalu jalankan perintah Docker dari terminal WSL.
- **Supabase project** (free tier) — untuk database dan authentication. Buat di [supabase.com](https://supabase.com) atau gunakan shared dev project milik pemilik repo.

## Clone Repo

```bash
git clone git@github.com:fauzanharsya/rute-kunjungan.git
cd rute-kunjungan
```

## Setup

### 1. Install dependencies

```bash
pnpm install --frozen-lockfile
```

Perintah ini juga memasang Git hook Husky (lihat [Git Hook dan CI](#git-hook-dan-ci)).

### 2. Konfigurasi environment variables

Seluruh konfigurasi ada di **satu file `.env`** di root project. File ini dibaca oleh Prisma CLI maupun Next.js, sehingga tidak ada `.env.local` terpisah.

```bash
cp .env.example .env
```

Lalu isi nilainya:

```env
DATABASE_URL=<SUPABASE_TRANSACTION_POOLER_CONNECTION_STRING>
DIRECT_URL=<SUPABASE_SESSION_POOLER_CONNECTION_STRING>
NEXT_PUBLIC_SUPABASE_URL=<SUPABASE_PROJECT_URL>
NEXT_PUBLIC_SUPABASE_ANON_KEY=<SUPABASE_ANON_KEY>
OSRM_BASE_URL=http://localhost:5000
NOMINATIM_BASE_URL=https://nominatim.openstreetmap.org
```

Penjelasan tiap variabel ada di bagian [Environment Variables](#environment-variables), dan cara mengambil kredensial dari Supabase ada di [Kredensial Supabase](#kredensial-supabase).

Minta nilai shared development environment kepada pemilik project melalui password manager atau kanal privat. Jangan mengirim secret melalui repository, issue, atau release asset. **Jangan pernah commit `.env`** — file ini sudah masuk `.gitignore`.

Restart `pnpm dev` setiap kali `.env` diubah.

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

1. Menjalankan service initializer `osm-data` untuk mengunduh PBF Jabodetabek (`jabodetabek.osm.pbf` — ±143 MiB) dari [sumber data](#sumber-data-peta) jika belum ada di `./osrm-data/`.
2. Memverifikasi **SHA-256 checksum** file PBF sebelum digunakan. Jika checksum tidak cocok, file akan diunduh ulang.
3. Menjalankan `osrm-extract`, `osrm-partition`, dan `osrm-customize` hanya jika output MLD (`*.osrm.partition` dan `*.osrm.cell_metrics`) belum ada.
4. Menjalankan OSRM routing server dengan algoritma **MLD (Multi-Level Dijkstra)**.

Total ruang disk yang diperlukan untuk PBF dan data terproses sekitar **±700 MiB**. Siapkan minimal 4 GB RAM; proses pertama biasanya memerlukan beberapa menit, tergantung koneksi dan perangkat.

### Sumber Data Peta

File data peta **tidak disimpan di repository ini**. File tersebut di-host sebagai GitHub Release pada repository publik terpisah, [`skripsi-rute-kunjungan-osm-data`](https://github.com/fauzanharsya/skripsi-rute-kunjungan-osm-data/releases/tag/v1.0.0):

```text
https://github.com/fauzanharsya/skripsi-rute-kunjungan-osm-data/releases/download/v1.0.0/jabodetabek.osm.pbf
```

Isinya adalah data peta Jabodetabek dari [OpenStreetMap](https://www.openstreetmap.org/copyright) (© kontributor OpenStreetMap, lisensi ODbL). `docker compose up -d` mengunduhnya otomatis ke `./osrm-data/`, jadi tidak perlu mengunduh manual.

Jika unduhan otomatis gagal (misalnya tanpa koneksi ke GitHub), unduh file di atas lewat browser, simpan sebagai `osrm-data/jabodetabek.osm.pbf` (buat foldernya bila belum ada), lalu jalankan `docker compose up -d` lagi. File harus cocok dengan nilai `EXPECTED_SHA256` di `docker-compose.yml`; jika tidak, Docker akan mengunduh ulang.

Untuk memakai data lain, ubah `PBF_URL` dan `EXPECTED_SHA256` pada service `osm-data` di `docker-compose.yml`, lalu hapus folder `./osrm-data/` agar data diproses ulang.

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

## Environment Variables

Semua variabel ditulis di satu file `.env`. Contoh lengkap dengan komentar ada di `.env.example`.

| Variable                        | Wajib | Dibaca oleh                  | Keterangan                                                                                  |
| ------------------------------- | ----- | ---------------------------- | ------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                  | Ya    | Prisma Client, Prisma CLI    | Connection string **transaction pooler** Supabase (port `6543`) untuk runtime aplikasi      |
| `DIRECT_URL`                    | Ya    | Prisma CLI                   | Connection string **session pooler** Supabase (port `5432`) untuk migrasi dan Prisma Studio |
| `NEXT_PUBLIC_SUPABASE_URL`      | Ya    | Next.js (browser dan server) | Project URL Supabase                                                                        |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Ya    | Next.js (browser dan server) | Anon/public key Supabase                                                                    |
| `OSRM_BASE_URL`                 | Ya    | Server                       | `http://localhost:5000` untuk lokal; endpoint Cloudflare Tunnel HTTPS untuk production      |
| `NOMINATIM_BASE_URL`            | Ya    | Server                       | `https://nominatim.openstreetmap.org` untuk development                                     |
| `NOMINATIM_CONTACT_EMAIL`       | Tidak | Server                       | Email kontak pada header `User-Agent` Nominatim. Default: `contact@rutekunjungan.com`       |
| `SUPABASE_SERVICE_ROLE_KEY`     | Tidak | Server                       | Saat ini belum dipakai oleh kode aplikasi. Jika kelak dipakai, hanya di server-side         |

Variabel wajib yang kosong akan memunculkan `MissingEnvironmentVariableError` saat aplikasi mengaksesnya.

> **Catatan**: `SUPABASE_SERVICE_ROLE_KEY` melewati Row Level Security. Jangan pernah ekspos ke browser dan jangan beri awalan `NEXT_PUBLIC_`.

> Jika ada variabel baru yang ditambahkan, update juga `.env.example` dan tabel di atas. Jangan pernah commit secret yang sesungguhnya.

---

## Supabase Development

### Membuat Supabase project

1. Buka [supabase.com](https://supabase.com) dan login.
2. Klik **New project**, beri nama (contoh: `rutekunjungan-dev`), set database password, pilih region terdekat.
3. Tunggu provisioning (~1–2 menit).

### Kredensial Supabase

| Variable                        | Lokasi                                                                 |
| ------------------------------- | ---------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`      | **Project Settings → API → Project URL**                               |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | **Project Settings → API → anon public**                               |
| `DATABASE_URL`                  | Tombol **Connect** di dashboard → **Transaction pooler** (port `6543`) |
| `DIRECT_URL`                    | Tombol **Connect** di dashboard → **Session pooler** (port `5432`)     |

Gunakan host **pooler** (`aws-0-REGION.pooler.supabase.com`) untuk kedua connection string. Host direct `db.PROJECT_REF.supabase.co` hanya punya alamat IPv6 sehingga tidak bisa dijangkau dari jaringan tanpa IPv6 (misalnya WSL, banyak ISP rumahan, dan Vercel). Format lengkapnya ada di komentar `.env.example`.

### Supabase Auth

1. Di dashboard Supabase, buka **Authentication → Providers**.
2. Pastikan **Email** auth sudah enabled (default).
3. Untuk login Google, aktifkan provider **Google** dan isi Client ID serta Client Secret dari Google Cloud Console. Langkah ini opsional; tanpa itu hanya tombol "Masuk dengan Google" yang tidak berfungsi.
4. Di **Authentication → URL Configuration → Redirect URLs**, tambahkan URL eksak berikut untuk development lokal:
   - `http://localhost:3000/auth/callback`
   - `http://localhost:3000/auth/callback/recovery`
5. Untuk production, tambahkan URL eksak yang sama menggunakan origin aplikasi production, misalnya:
   - `https://your-app.example.com/auth/callback`
   - `https://your-app.example.com/auth/callback/recovery`
6. Ganti hanya origin placeholder production dengan domain aplikasi yang sebenarnya. Jangan gunakan wildcard domain atau path yang luas untuk callback autentikasi.

Pengaturan email production (Brevo SMTP) dan Cloudflare dibahas di [`docs/deployment.md`](docs/deployment.md).

---

## Nominatim — Catatan Penggunaan

Project ini menggunakan **public Nominatim instance** (`https://nominatim.openstreetmap.org`) untuk geocoding (forward & reverse).

- **Usage limits**: Public Nominatim membatasi penggunaan maksimal sekitar 1 request per detik per aplikasi. Untuk development ringan tidak masalah, tetapi jangan melakukan request massal atau autocomplete setiap ketikan.
- **Production**: Untuk production, pertimbangkan self-hosted Nominatim atau gunakan provider geocoding komersial.
- **User-Agent**: Aplikasi mengirim `User-Agent: RuteKunjungan/0.1 (contact: <NOMINATIM_CONTACT_EMAIL>)`. Isi `NOMINATIM_CONTACT_EMAIL` dengan email yang bisa dihubungi agar request tidak diblokir.

---

## Scripts

| Script              | Deskripsi                                                                                |
| ------------------- | ---------------------------------------------------------------------------------------- |
| `pnpm dev`          | Start development server                                                                 |
| `pnpm build`        | Production build                                                                         |
| `pnpm lint`         | Run ESLint                                                                               |
| `pnpm lint:fix`     | Run ESLint dengan perbaikan otomatis                                                     |
| `pnpm typecheck`    | Run TypeScript type checking                                                             |
| `pnpm test`         | Run tests (Node.js test runner via tsx)                                                  |
| `pnpm prisma`       | Prisma CLI                                                                               |
| `pnpm deployer:dev` | Push branch saat ini ke branch preview `dev-1` atau `dev-2` (interaktif, ada konfirmasi) |

### Benchmark ACO (opsional)

Pengukuran waktu komputasi dan kualitas solusi ACO dijalankan manual dan membutuhkan OSRM lokal yang sudah siap:

```bash
pnpm exec tsx scripts/benchmark-aco.ts
```

Hasilnya ditulis ke `docs/validation/` (`aco-benchmark-matrices.json` dan `aco-benchmark-results.json`). Skrip membaca `OSRM_BASE_URL` dari environment shell, dengan default `http://localhost:5000`.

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

## Git Hook dan CI

- **Husky `pre-push`** menjalankan `pnpm lint`, `pnpm typecheck`, dan `pnpm test`. Push akan dibatalkan jika salah satunya gagal.
- **GitHub Actions** (`.github/workflows/ci.yml`) berjalan pada push dan pull request ke `main`: validasi schema Prisma, lint, typecheck, test, lalu build. Workflow ini memakai `DATABASE_URL` dan `DIRECT_URL` dummy, jadi tidak ada koneksi database dan tidak ada secret yang dipakai. Perubahan yang hanya menyentuh `docs/` atau file `.md` melewati CI.

---

## Deployment

Aplikasi di-deploy ke **Vercel** (region `sin1`), sedangkan OSRM berjalan di **Tencent Cloud Lighthouse** dan diakses lewat **Cloudflare Tunnel**. Branch `main`, `dev-1`, dan `dev-2` otomatis di-deploy oleh Vercel (lihat `vercel.json`); branch lain tidak.

Langkah lengkap (domain, DNS, OSRM, tunnel, email Brevo, Vercel) ada di [`docs/deployment.md`](docs/deployment.md).

---

## Project Structure

```
app/
├── (auth)/              # login, register, forgot-password, reset-password
├── (main)/              # Main app shell
│   ├── beranda/         # Dashboard
│   ├── rute/            # Alur optimasi rute (titik-awal, pelanggan, titik-akhir, konfirmasi, hasil)
│   ├── pelanggan/       # CRUD pelanggan
│   ├── riwayat/         # Riwayat rute
│   ├── profil/          # Profil dan alamat tersimpan
│   └── pengaturan/      # Pengaturan kendaraan dan BBM
├── auth/callback/       # Callback Supabase Auth (termasuk recovery)
└── api/                 # addresses, auth, customers, geocode, osrm, profile, routes, settings
components/              # UI (ui/, map/, forms/) dan komponen per fitur
hooks/                   # React hooks
lib/
├── aco/                 # Algoritma ACO (fungsi murni)
├── osrm/, nominatim/    # Klien OSRM dan Nominatim
├── db/, auth/, guest/   # Akses database, helper Supabase Auth, penyimpanan mode tamu
└── ...                  # google-maps, route-history, validation, dan lainnya
prisma/                  # schema.prisma dan migrations
scripts/                 # benchmark-aco.ts, deploy-dev.ts
tests/                   # Test per modul
docs/                    # Dokumentasi (business-logic, deployment, tech stack)
```

### Ignored / Generated Files

File dan direktori berikut tidak perlu di-commit dan sudah masuk `.gitignore`:

| Path                         | Keterangan                                                                                                             |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `node_modules/`              | Dependency — dibuat ulang via `pnpm install`                                                                           |
| `.next/`                     | Build output Next.js                                                                                                   |
| `osrm-data/`                 | Data OSRM (PBF + hasil preprocessing) — dibuat ulang oleh Docker                                                       |
| `OSM map data/`, `*.osm.pbf` | File sumber OSM lokal — dataset runtime diunduh otomatis oleh Docker                                                   |
| `*.osrm`, `*.osrm.*`         | Output routing OSRM — dihasilkan dari preprocessing                                                                    |
| `.env`, `.env.*`             | Environment variables — harus disuplai secara aman, jangan pernah di-commit. Hanya `.env.example` yang boleh di-commit |

---

## Dokumentasi

| File                                           | Isi                                                                                      |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------- |
| [`docs/business-logic/`](docs/business-logic/) | Diagram UML (use case, activity, sequence, class, component, ERD) dan deskripsi use case |
| [`docs/tech stack.md`](docs/tech%20stack.md)   | Ringkasan teknologi yang dipakai                                                         |
| [`docs/deployment.md`](docs/deployment.md)     | Panduan deployment production                                                            |

---

## Troubleshooting

### `MissingEnvironmentVariableError`

Salah satu variabel wajib di `.env` kosong atau belum ada. Bandingkan `.env` dengan `.env.example`, lalu restart `pnpm dev`.

### Prisma tidak bisa terhubung ke database (`Can't reach database server`)

Biasanya karena connection string memakai host direct `db.PROJECT_REF.supabase.co` yang hanya IPv6. Ganti dengan connection string **pooler** dari tombol **Connect** di dashboard Supabase (lihat [Kredensial Supabase](#kredensial-supabase)).

### `curl: (56) Connection reset by peer` atau OSRM tidak merespons

OSRM mungkin masih melakukan preprocessing. Cek log:

```bash
docker compose logs -f osm-data osrm
```

Tunggu sampai muncul **"running and waiting for requests"**. Proses extract-partition-customize untuk Jabodetabek memakan waktu beberapa menit.

### Unduhan data peta gagal atau checksum tidak cocok

Service `osm-data` mengunduh PBF dari repository `skripsi-rute-kunjungan-osm-data` (lihat [Sumber Data Peta](#sumber-data-peta)). Cek log dengan `docker compose logs osm-data`. Pastikan koneksi ke `github.com` berjalan, atau unduh file secara manual dan simpan sebagai `osrm-data/jabodetabek.osm.pbf`. Unduhan ditulis ke file `.part` lebih dulu dan baru dipakai setelah checksum cocok, jadi cukup jalankan `docker compose up -d` lagi untuk mengulang. Jika gagal berulang kali, hapus `osrm-data/jabodetabek.osm.pbf` dan `osrm-data/jabodetabek.osm.pbf.part` terlebih dulu.

### Port 5000 sudah dipakai

Ubah port mapping di `docker-compose.yml`:

```yaml
ports:
  - "5001:5000"
```

Lalu sesuaikan `OSRM_BASE_URL=http://localhost:5001` di `.env`.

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
