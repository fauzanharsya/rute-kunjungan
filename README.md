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

- Node.js >= 18
- pnpm
- Docker (for local OSRM)

## Setup

```bash
# Install dependencies
pnpm install

# Copy environment variables
cp .env.example .env.local
# Edit .env.local with your Supabase project credentials

# Generate Prisma client and run migrations
pnpm prisma generate
pnpm prisma migrate dev

# Start development server
pnpm dev
```

## Local OSRM

OSRM requires an OSM extract to prepare routing data.

### Data Preparation

The `docker-compose.yml` in this project automatically downloads the Indonesia OSM extract and prepares routing data on first run. This process requires:

- **Disk space**: ~10-15 GB for Indonesia extract + processed data
- **RAM**: At least 4 GB recommended for `osrm-extract`
- **Time**: 10-30 minutes depending on hardware

The data directory `./osrm-data/` is mounted into the container and persists across restarts.

### Starting OSRM

```bash
docker compose up -d
```

This starts OSRM on `http://localhost:5000`. Verify it is running:

```bash
curl "http://localhost:5000/route/v1/driving/106.8,-6.2;106.9,-6.3?overview=false"
```

For a smaller test extract (e.g., Jakarta only or a country with smaller size), replace the download URL in `docker-compose.yml` with a URL from [Geofabrik](https://download.geofabrik.de/).

### Environment Variable

Set `OSRM_BASE_URL=http://localhost:5000` in `.env.local` for local development.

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
