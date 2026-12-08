# Component Diagram

Component diagram menggambarkan struktur aplikasi dalam bentuk komponen perangkat lunak dan ketergantungan di antaranya. Diagram ini melengkapi class diagram yang bersifat konseptual, karena aplikasi dibangun dengan Next.js yang berbasis komponen. Satzinger, Jackson, dan Burd (2016, hlm. 23, 162, dan 166) menggunakan UML component diagram untuk memodelkan arsitektur sistem dan komponen aplikasi pada tahap perancangan, termasuk untuk sistem berbasis peramban.

Setiap kotak komponen mewakili satu folder atau kelompok modul yang benar-benar ada di repositori, sehingga nama di diagram dapat ditelusuri langsung ke kode. Garis putus-putus berpanah adalah ketergantungan (*dependency*): komponen di pangkal panah memakai komponen di ujung panah. Simbol lingkaran (*lollipop*) adalah antarmuka yang disediakan sebuah komponen.

Diagram disajikan dalam dua tingkat:

1. **Arsitektur komponen sistem**, yaitu pembagian komponen di peramban, server Next.js, dan layanan eksternal.
2. **Struktur komponen antarmuka**, yaitu susunan halaman App Router, komponen fitur, dan komponen dasar di sisi klien.

### Component Diagram 1 — Arsitektur Komponen Sistem

```plantuml
@startuml
left to right direction
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
skinparam componentStyle uml2
skinparam nodesep 30
skinparam ranksep 70
title Component Diagram - Arsitektur Komponen Sistem

node "Peramban Pengguna" as Browser {
  component "Halaman\napp/(auth), app/(main)" as Pages
  component "Komponen Antarmuka\ncomponents/*" as Comp
  component "Hooks dan Klien Data\nhooks, lib/customers,\nlib/saved-addresses, lib/settings,\nlib/profile, lib/route-history" as ClientData
  component "Penyimpanan Tamu\nlib/guest" as Guest
  component "Tautan Navigasi\nlib/google-maps" as GLink
}

package "Modul Bersama" as Shared {
  component "Autentikasi\nlib/auth" as Auth
  component "Logika Rencana Rute\nlib/routes" as Routes
  component "Validasi\nlib/validation" as Valid
}

node "Server Next.js (Vercel)" as Server {
  interface "HTTP JSON\n/api/*" as IApi
  component "API Routes\napp/api/*" as API
  component "Modul ACO\nlib/aco" as ACO
  component "Akses Data\nlib/db (Prisma)" as DB
  component "Klien OSRM\nlib/osrm" as OSRMc
  component "Klien Nominatim\nlib/nominatim" as NOMc
}

rectangle "Layanan Eksternal" as Ext {
  component "Tile OpenStreetMap" as OSM
  component "Supabase Auth" as SAuth
  component "Nominatim" as NOM
  component "OSRM\n(Tencent Cloud)" as OSRM
  database "PostgreSQL\n(Supabase)" as PG
}

IApi - API

Pages ..> Comp
Pages ..> ClientData
Comp ..> ClientData
Comp ..> GLink
ClientData ..> Guest
ClientData ..> IApi
Browser ..> Shared
API ..> Shared

API ..> ACO
API ..> DB
API ..> OSRMc
API ..> NOMc

Comp ..> OSM
Auth ..> SAuth
NOMc ..> NOM
OSRMc ..> OSRM
DB ..> PG
@enduml
```

### Component Diagram 2 — Struktur Komponen Antarmuka

```plantuml
@startuml
left to right direction
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
skinparam componentStyle uml2
skinparam nodesep 20
skinparam ranksep 70
title Component Diagram - Struktur Komponen Antarmuka

package "Halaman (app/)" as PkgPages {
  component "Layout Akar\napp/layout.tsx" as PLayout
  component "Halaman Awal\napp/page.tsx" as PRoot
  component "Autentikasi\napp/(auth)" as PAuth
  component "Beranda\napp/(main)/beranda" as PHome
  component "Riwayat\napp/(main)/riwayat" as PHist
  component "Rencana Rute\napp/(main)/rute" as PRoute
  component "Pelanggan\napp/(main)/pelanggan" as PCust
  component "Profil dan Alamat\napp/(main)/profil" as PProf
  component "Pengaturan Kendaraan\napp/(main)/pengaturan" as PSet
}

package "Komponen Fitur" as PkgFeat {
  component "components/history" as CHist
  component "components/route" as CRoute
  component "components/customers" as CCust
  component "components/profile" as CProf
  component "components/settings" as CSet
}

package "Komponen Bersama" as PkgShared {
  component "components/auth" as CAuth
  component "components/pwa" as CPwa
  component "components/forms" as CForms
  component "components/map" as CMap
}

package "Komponen Dasar" as PkgBase {
  component "Primitif UI (shadcn/ui)\ncomponents/ui" as CUi
  component "Tata Letak\ncomponents/layout" as CLayout
  component "State dan Data\nhooks" as CHooks
}

PLayout ..> CAuth
PLayout ..> CPwa
PAuth ..> CAuth
PRoot ..> CRoute
PHome ..> CHist
PHist ..> CHist
PRoute ..> CRoute
PCust ..> CCust
PProf ..> CProf
PSet ..> CSet
CHist ..> CRoute

PkgFeat ..> PkgShared
PkgShared ..> PkgBase
@enduml
```

## Penjelasan

### Arsitektur Komponen Sistem

- **Peramban Pengguna** menjalankan halaman dan komponen React. `Hooks dan Klien Data` mengambil data dari server melalui antarmuka `HTTP JSON` (`/api/*`) pada mode akun, dan dari `Penyimpanan Tamu` (`lib/guest`, penyimpanan perangkat) pada mode tamu.
- **Modul Bersama** dipakai di peramban maupun di server. `lib/auth` mengelola sesi melalui Supabase Auth, `lib/routes` menyimpan aturan langkah rencana dan perhitungan estimasi, dan `lib/validation` memeriksa data masukan.
- **Server Next.js** menyediakan API Routes. Untuk optimasi, `app/api/routes` mengambil matriks jarak dari OSRM melalui `lib/osrm`, menjalankan `lib/aco`, lalu menyimpan hasil melalui `lib/db`. `lib/aco` terdiri atas fungsi murni yang tidak mengakses jaringan maupun basis data.
- **Layanan Eksternal**: tile OpenStreetMap untuk peta, Supabase Auth untuk akun, Nominatim untuk pencarian alamat, OSRM di Tencent Cloud untuk jarak dan geometri jalan, serta PostgreSQL (Supabase) untuk data akun.
- Google Maps tidak digambar sebagai komponen. `Tautan Navigasi` (`lib/google-maps`) hanya menyusun tautan Google Maps, lalu peramban membukanya di tab atau aplikasi baru. Sistem tidak memanggil API Google Maps dan tidak menerima data darinya, sehingga Google Maps berada di luar sistem.
- Pencarian alamat dari komponen peta melewati `/api/geocode`, sehingga peramban tidak memanggil Nominatim secara langsung. `app/api/osrm` tersedia sebagai proksi OSRM, tetapi tidak dipanggil oleh antarmuka.

### Struktur Komponen Antarmuka

- **Halaman** adalah rute App Router. `app/layout.tsx` membungkus semua halaman dengan penyedia sesi dan pendaftaran PWA. `app/(main)/rute` berisi enam halaman untuk alur lima langkah, yaitu titik awal, pelanggan, titik akhir, konfirmasi, dan hasil.
- **Komponen Fitur** dipakai oleh satu kelompok halaman. **Komponen Bersama** dipakai lintas fitur, misalnya `components/map` untuk peta dan pemilih lokasi, `components/forms` untuk formulir pelanggan dan alamat, serta `components/auth` untuk sesi dan dialog akun.
- **Komponen Dasar** dipakai oleh semua lapisan di atasnya. `components/ui` berisi primitif shadcn/ui seperti tombol, kartu, dialog, dan kolom isian, `components/layout` berisi kerangka halaman dan navigasi, dan `hooks` berisi pengelolaan state dan data.
- Agar diagram tidak dipenuhi panah, setiap halaman hanya digambar ke komponen fitur utamanya, sedangkan pemakaian lapisan bersama dan dasar digambar sekali pada tingkat paket. Rincian lengkap hasil penelusuran `import` ada pada tabel berikut.

| Halaman | Komponen yang dipakai (selain `components/ui`, `components/layout`, dan `hooks`) |
| --- | --- |
| `app/layout.tsx` | `components/auth`, `components/pwa` |
| `app/page.tsx` | `components/route` (pemberitahuan mode tamu) |
| `app/(auth)` | `components/auth`, `components/forms` |
| `app/(main)/beranda` | `components/history`, `components/auth` |
| `app/(main)/pelanggan` | `components/customers`, `components/forms`, `components/map` |
| `app/(main)/rute` | `components/route`, `components/forms`, `components/auth` |
| `app/(main)/riwayat` | `components/history` |
| `app/(main)/profil` | `components/profile`, `components/forms`, `components/map`, `components/pwa`, `components/auth` |
| `app/(main)/pengaturan` | `components/settings`, `components/auth` |

| Komponen fitur | Komponen lain yang dipakai |
| --- | --- |
| `components/route` | `components/map`, `components/forms`, `components/auth` |
| `components/history` | `components/route`, `components/map`, `components/auth` |
| `components/forms` | `components/map` |
| `components/customers`, `components/profile`, `components/settings` | hanya komponen dasar |
