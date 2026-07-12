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
- **Deployment**: Vercel (app) + DigitalOcean Droplet (OSRM)

## Prerequisites

- **Node.js** >= 18
- **pnpm** (package manager — install: `npm install -g pnpm`)
- **Docker** (for local OSRM)
- **Supabase account** (free tier) — for database and authentication
- **Supabase project** — create one at [supabase.com](https://supabase.com)

## Setup

### 1. Install dependencies

```bash
pnpm install
```

### 2. Configure environment variables

```bash
cp .env.example .env.local
```

Edit `.env.local` with your Supabase project credentials (see [Supabase Development](#supabase-development) below).

### 3. Generate Prisma client & run migrations

```bash
pnpm prisma generate
pnpm prisma migrate dev
```

### 4. Start development server

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Supabase Development

This project uses Supabase for both PostgreSQL database and authentication.

### Creating a Supabase project

1. Go to [supabase.com](https://supabase.com) and sign in.
2. Click **New project**, choose a name (e.g., `rutekunjungan-dev`), set a database password, and select a region close to you.
3. Wait for the project to provision (~1–2 minutes).

### Getting your credentials

From your Supabase project dashboard, navigate to **Project Settings → API**:

| Variable | Where to find |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | **Project Settings → API → Project URL** |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | **Project Settings → API → anon public** |
| `SUPABASE_SERVICE_ROLE_KEY` | **Project Settings → API → service_role secret** (keep secret!) |
| `DATABASE_URL` | **Project Settings → Database → Connection string → URI** (select **PgBouncer** for serverless/transaction mode) |
| `DIRECT_URL` | **Project Settings → Database → Connection string → URI** (select **Direct** for migrations and `prisma studio`) |

### Important notes on Supabase connection strings

- `DATABASE_URL` should use the **PgBouncer** connection string (port `6543`) for serverless/transaction mode compatibility with Supabase.
- `DIRECT_URL` should use the **Direct** connection string (port `5432`) for running `prisma migrate dev` and `prisma studio`.
- The `SUPABASE_SERVICE_ROLE_KEY` bypasses Row Level Security — use it only in server-side trusted contexts like API routes. Never expose it to the browser.
- Only variables prefixed with `NEXT_PUBLIC_` are safe to use in client components.

### Enabling Supabase Auth

1. In your Supabase dashboard, go to **Authentication → Providers**.
2. Ensure **Email** auth is enabled (it is by default).
3. For local development, add `http://localhost:3000/auth/callback` to the **Redirect URLs** in **Authentication → Settings**.

### Example `.env.local` values

Replace the placeholders with your own project credentials:

```
DATABASE_URL=postgresql://postgres:[YOUR-PASSWORD]@db.[YOUR-PROJECT-REF].supabase.co:6543/postgres
DIRECT_URL=postgresql://postgres:[YOUR-PASSWORD]@db.[YOUR-PROJECT-REF].supabase.co:5432/postgres
NEXT_PUBLIC_SUPABASE_URL=https://[YOUR-PROJECT-REF].supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=[YOUR-ANON-KEY]
SUPABASE_SERVICE_ROLE_KEY=[YOUR-SERVICE-ROLE-KEY]
OSRM_BASE_URL=http://localhost:5000
NOMINATIM_BASE_URL=https://nominatim.openstreetmap.org
```

> **Note:** For `NOMINATIM_BASE_URL`, you can use the public Nominatim instance (`https://nominatim.openstreetmap.org`) for development, but be aware of usage limits. For production, consider a self-hosted Nominatim instance.

---

## Local OSRM

OSRM requires an OSM extract to prepare routing data (road network, traffic rules, etc.).

### Data Preparation (Automated)

The `docker-compose.yml` in this project **automatically** handles the entire process:

1. Downloads the latest Indonesia OSM extract from Geofabrik.
2. Runs `osrm-extract`, `osrm-partition`, and `osrm-customize` to prepare routing data.
3. Starts the OSRM routing server on port `5000`.

This auto-setup runs only on the first start. Prepared data is cached in `./osrm-data/` and reused on subsequent starts.

### Resource Requirements

- **Disk space**: ~10–15 GB for the Indonesia extract + processed `.osrm` files.
- **RAM**: At least 4 GB recommended. The `osrm-extract` step is memory-intensive.
- **Time**: 10–30 minutes depending on your internet speed (download) and hardware (extraction).

### Data Volume

The `./osrm-data/` directory at the project root is mounted to `/data` inside the OSRM container. This volume persists across restarts and contains:

- `*.osm.pbf` — the downloaded raw OSM extract.
- `*.osrm`, `*.osrm.*` — the prepared routing data files (`.osrm`, `.osrm.nbg_nodes`, `.osrm.cnbg`, etc.).
- Do not delete this directory unless you want to force a fresh download and re-extraction.

### Starting OSRM

```bash
docker compose up -d
```

This starts OSRM on `http://localhost:5000`. Verify it is running:

```bash
curl "http://localhost:5000/route/v1/driving/106.8,-6.2;106.9,-6.3?overview=false"
```

Expected response: a JSON object with `"code":"Ok"`.

### Using a Smaller Extract (for faster development)

The Indonesia extract is large. If you only need to test with a smaller area (e.g., Jakarta or Bali), modify the download URL in `docker-compose.yml`:

1. Go to [Geofabrik — Indonesia](https://download.geofabrik.de/asia/indonesia.html).
2. Right-click a smaller region (e.g., `indonesia-java-latest.osm.pbf`) and copy the link.
3. Replace the `wget` URL inside the `osrm` service `command` block in `docker-compose.yml`.
4. Delete the `./osrm-data/` directory to force re-extraction.
5. Restart: `docker compose up -d`.

### Environment Variable

Set `OSRM_BASE_URL=http://localhost:5000` in `.env.local` for local development. For production, point to your DigitalOcean Droplet OSRM instance.

---

## Scripts

| Script | Description |
|--------|-------------|
| `pnpm dev` | Start development server |
| `pnpm build` | Production build |
| `pnpm lint` | Run ESLint |
| `pnpm typecheck` | Run TypeScript type checking |
| `pnpm test` | Run tests (Node.js test runner) |
| `pnpm prisma` | Prisma CLI |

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

## License

MIT
