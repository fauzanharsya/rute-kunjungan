# Use Case Diagram

Sistem memiliki lebih dari sembilan use case. Sesuai Dennis, Wixom, dan Tegarden (2015, hlm. 127), use case dikelompokkan ke dalam *package* agar diagram mudah dibaca dan kompleksitas model tetap wajar. Diagram ikhtisar menampilkan batas sistem dan *package* dengan simbol map bertab (Dennis dkk., 2015, hlm. 262). Setiap *package* kemudian dirinci dalam diagram tersendiri yang memuat aktor beserta asosiasinya (Dennis dkk., 2015, hlm. 265, diadaptasi dari Ambler, 2005), dan setiap diagram rinci berisi paling banyak sembilan use case. Notasi mengikuti Dennis, Wixom, dan Tegarden: aktor dihubungkan ke use case dengan garis asosiasi tanpa panah, `<<include>>` menunjuk ke use case yang selalu dijalankan, dan `<<extend>>` menunjuk dari use case opsional ke use case dasar yang diperluasnya.

## Peta Cakupan

| Diagram | Package di ikhtisar | Use case |
| --- | --- | --- |
| Ikhtisar | — | Batas sistem dan enam *package* |
| Grup A — Akses | A | UC1–UC6 |
| Grup B1 — Pelanggan | B1 | UC7–UC12, UC17 |
| Grup B2 — Alamat Tersimpan | B2 | UC13–UC17 |
| Grup B3 — Profil dan Pengaturan | B3 | UC18–UC21 |
| Grup C — Inti Pembuatan Rute | ringkasan C1 dan C2 | UC22, UC24, UC25, UC27, UC30 |
| Rincian C1a — Titik Awal dan Titik Akhir | C1 | UC17, UC22, UC23, UC25 |
| Rincian C1b — Pelanggan, Peninjauan, dan Optimasi | C1 | UC24, UC26–UC29 |
| Grup C2 — Hasil, Navigasi, dan Riwayat | C2 | UC30–UC35, UC32a, UC32b |

Aktor utama adalah `Pelaku UMKM`. Aktor pendukung adalah `Layanan Peta`, yaitu layanan eksternal untuk pencarian alamat dan perhitungan jarak jalan.

### Ikhtisar — Batas Sistem dan Package

```plantuml
@startuml
left to right direction
skinparam monochrome true
skinparam shadowing false
skinparam packageStyle folder
skinparam defaultFontName Arial

actor "Pelaku UMKM" as Pelaku
actor "Layanan Peta" as Peta

rectangle "Aplikasi Rute Kunjungan" {
  package "C2. Hasil, Navigasi, dan Riwayat" as PkgC2 {
    label "UC30–UC35" as LC2
  }
  package "C1. Pembuatan Rute Kunjungan" as PkgC1 {
    label "UC22–UC29, UC17" as LC1
  }
  package "B3. Profil dan Pengaturan" as PkgB3 {
    label "UC18–UC21" as LB3
  }
  package "B2. Alamat Tersimpan" as PkgB2 {
    label "UC13–UC17" as LB2
  }
  package "B1. Pelanggan" as PkgB1 {
    label "UC7–UC12, UC17" as LB1
  }
  package "A. Akses" as PkgA {
    label "UC1–UC6" as LA
  }
}

Pelaku -- PkgA
Pelaku -- PkgB1
Pelaku -- PkgB2
Pelaku -- PkgB3
Pelaku -- PkgC1
Pelaku -- PkgC2

PkgB1 -- Peta
PkgB2 -- Peta
PkgC1 -- Peta
@enduml
```

Setiap *package* diberi kode yang sama dengan judul diagram rincinya. Package `C1` dirinci dalam dua diagram (`C1a` dan `C1b`), sedangkan diagram `Grup C` merangkum lima tujuan inti yang melintasi package `C1` dan `C2`. Garis dari aktor ke *package* berarti aktor terlibat dengan use case di dalam *package* tersebut. Asosiasi ke setiap use case digambarkan pada diagram rinci.

### Grup A — Akses

```plantuml
@startuml
left to right direction
skinparam monochrome true
skinparam shadowing false
skinparam packageStyle rectangle
skinparam defaultFontName Arial

actor "Pelaku UMKM" as Pelaku

rectangle "Akses" {
  usecase "UC1 Menggunakan Aplikasi\nsebagai Tamu" as UC1
  usecase "UC2 Mendaftar Akun" as UC2
  usecase "UC3 Masuk ke Akun" as UC3
  usecase "UC4 Memulihkan\nKata Sandi" as UC4
  usecase "UC6 Keluar dari Akun" as UC6
  usecase "UC5 Menyalin Data\nTamu ke Akun" as UC5
}

Pelaku -- UC1
Pelaku -- UC2
Pelaku -- UC3
Pelaku -- UC4
Pelaku -- UC6
Pelaku -- UC5

UC2 <.. UC5 : <<extend>>
UC3 <.. UC5 : <<extend>>
@enduml
```

`UC5` ditawarkan otomatis setelah mendaftar atau masuk bila ada data tamu di perangkat. Pelaku juga dapat memulainya langsung dari menu Impor Data Tamu di halaman Akun. Penyalinan hanya berjalan bila pelaku menyetujuinya.

### Grup B1 — Pelanggan

```plantuml
@startuml
left to right direction
skinparam monochrome true
skinparam shadowing false
skinparam packageStyle rectangle
skinparam defaultFontName Arial

actor "Pelaku UMKM" as Pelaku
actor "Layanan Peta" as Peta

rectangle "Pelanggan" {
  usecase "UC7 Melihat Daftar\nPelanggan" as UC7
  usecase "UC12 Mencari Pelanggan" as UC12
  usecase "UC11 Melihat Detail\nPelanggan" as UC11
  usecase "UC8 Menambah Pelanggan" as UC8
  usecase "UC9 Mengubah Data\nPelanggan" as UC9
  usecase "UC10 Menghapus\nPelanggan" as UC10
  usecase "UC17 Menentukan\nLokasi di Peta" as UC17
}

Pelaku -- UC7
Pelaku -- UC12
Pelaku -- UC11
Pelaku -- UC8
Pelaku -- UC9
Pelaku -- UC10

UC8 ..> UC17 : <<include>>
UC9 <.. UC17 : <<extend>>
UC17 -- Peta
@enduml
```

`UC17` wajib saat menambah pelanggan dan opsional saat mengubah pelanggan, yaitu hanya bila titik lokasi ingin diubah.

### Grup B2 — Alamat Tersimpan

```plantuml
@startuml
left to right direction
skinparam monochrome true
skinparam shadowing false
skinparam packageStyle rectangle
skinparam defaultFontName Arial

actor "Pelaku UMKM" as Pelaku
actor "Layanan Peta" as Peta

rectangle "Alamat Tersimpan" {
  usecase "UC13 Melihat Daftar\nAlamat Tersimpan" as UC13
  usecase "UC14 Menambah\nAlamat Tersimpan" as UC14
  usecase "UC15 Mengubah\nAlamat Tersimpan" as UC15
  usecase "UC16 Menghapus\nAlamat Tersimpan" as UC16
  usecase "UC17 Menentukan\nLokasi di Peta" as UC17
}

Pelaku -- UC13
Pelaku -- UC14
Pelaku -- UC15
Pelaku -- UC16

UC14 ..> UC17 : <<include>>
UC15 <.. UC17 : <<extend>>
UC17 -- Peta
@enduml
```

### Grup B3 — Profil dan Pengaturan

```plantuml
@startuml
left to right direction
skinparam monochrome true
skinparam shadowing false
skinparam packageStyle rectangle
skinparam defaultFontName Arial

actor "Pelaku UMKM" as Pelaku

rectangle "Profil dan Pengaturan" {
  usecase "UC21 Mengubah Profil" as UC21
  usecase "UC20 Melihat Profil" as UC20
  usecase "UC19 Mengatur Harga BBM per Liter" as UC19
  usecase "UC18 Mengatur Konsumsi BBM" as UC18
}

Pelaku -- UC18
Pelaku -- UC19
Pelaku -- UC20
Pelaku -- UC21
@enduml
```

### Grup C — Inti Pembuatan Rute

```plantuml
@startuml
left to right direction
skinparam monochrome true
skinparam shadowing false
skinparam packageStyle rectangle
skinparam defaultFontName Arial

actor "Pelaku UMKM" as Pelaku

rectangle "Pembuatan Rute Kunjungan" {
  usecase "UC30 Melihat Hasil Rute Optimal" as UC30
  usecase "UC27 Meninjau dan Mengonfirmasi Rencana" as UC27
  usecase "UC25 Menentukan Titik Akhir" as UC25
  usecase "UC24 Memilih Pelanggan untuk Rencana" as UC24
  usecase "UC22 Menentukan Titik Awal Perjalanan" as UC22
}

Pelaku -- UC22
Pelaku -- UC24
Pelaku -- UC25
Pelaku -- UC27
Pelaku -- UC30
@enduml
```

Diagram ini merangkum lima tujuan inti pelaku sesuai lima langkah alur aplikasi. Urutan langkah tidak digambarkan dengan panah karena use case diagram tidak memodelkan urutan. Urutan dijelaskan pada activity diagram.

### Rincian C1a — Titik Awal dan Titik Akhir

```plantuml
@startuml
left to right direction
skinparam monochrome true
skinparam shadowing false
skinparam packageStyle rectangle
skinparam defaultFontName Arial

actor "Pelaku UMKM" as Pelaku
actor "Layanan Peta" as Peta

rectangle "Titik Awal dan Titik Akhir" {
  usecase "UC22 Menentukan Titik\nAwal Perjalanan" as UC22
  usecase "UC25 Menentukan\nTitik Akhir" as UC25
  usecase "UC23 Memilih Alamat Tersimpan\nsebagai Titik Awal" as UC23
  usecase "UC17 Menentukan\nLokasi di Peta" as UC17
}

Pelaku -- UC22
Pelaku -- UC25

UC22 <.. UC23 : <<extend>>
UC22 <.. UC17 : <<extend>>
UC25 <.. UC17 : <<extend>>
UC17 -- Peta
@enduml
```

### Rincian C1b — Pelanggan, Peninjauan, dan Optimasi

```plantuml
@startuml
left to right direction
skinparam monochrome true
skinparam shadowing false
skinparam packageStyle rectangle
skinparam defaultFontName Arial

actor "Pelaku UMKM" as Pelaku
actor "Layanan Peta" as Peta

rectangle "Pelanggan, Peninjauan, dan Optimasi" {
  usecase "UC24 Memilih Pelanggan\nuntuk Rencana" as UC24
  usecase "UC27 Meninjau dan\nMengonfirmasi Rencana" as UC27
  usecase "UC26 Mengubah\nRencana Kunjungan" as UC26
  usecase "UC28 Mengoptimalkan\nRute" as UC28
  usecase "UC29 Memperoleh Data\nJarak dan Durasi Jalan" as UC29
}

Pelaku -- UC24
Pelaku -- UC27

UC27 <.. UC26 : <<extend>>
UC27 ..> UC28 : <<include>>
UC28 ..> UC29 : <<include>>
UC29 -- Peta
@enduml
```

### Grup C2 — Hasil, Navigasi, dan Riwayat

```plantuml
@startuml
left to right direction
skinparam monochrome true
skinparam shadowing false
skinparam packageStyle rectangle
skinparam defaultFontName Arial

actor "Pelaku UMKM" as Pelaku

rectangle "Hasil, Navigasi, dan Riwayat" {
  usecase "UC30 Melihat Hasil\nRute Optimal" as UC30
  usecase "UC33 Melihat Riwayat" as UC33
  usecase "UC34 Melihat Detail\nRiwayat" as UC34
  usecase "UC35 Menghapus\nRiwayat" as UC35
  usecase "UC31 Menampilkan Estimasi\n(BBM, Biaya, Waktu)" as UC31
  usecase "UC32 Membuka Rute di\nNavigasi Eksternal" as UC32
  usecase "UC32a Menavigasi\nSatu Tujuan" as UC32a
  usecase "UC32b Menyalin Tautan\nRute Bertahap" as UC32b
}

Pelaku -- UC30
Pelaku -- UC33
Pelaku -- UC34
Pelaku -- UC35

UC30 ..> UC31 : <<include>>
UC34 ..> UC31 : <<include>>
UC30 <... UC32 : <<extend>>
UC34 <... UC32 : <<extend>>
UC32 <.. UC32b : <<extend>>
UC32 <.. UC32a : <<extend>>
@enduml
```

## Penjelasan

- **Pelaku UMKM** adalah aktor utama yang memulai setiap use case.
- **Layanan Peta** adalah aktor pendukung eksternal. Aktor ini mendukung `UC17 Menentukan Lokasi di Peta` (pencarian alamat dan perkiraan alamat dari titik) serta `UC29 Memperoleh Data Jarak dan Durasi Jalan`. `UC17` yang sama digunakan pada Grup B1, B2, dan C1a.
- **`<<include>>`** dipakai bila use case dasar selalu menjalankan use case lain: `UC8` dan `UC14` selalu menentukan lokasi di peta, `UC27` selalu berlanjut ke `UC28`, `UC28` selalu memperoleh data jarak (`UC29`), serta `UC30` dan `UC34` selalu menampilkan estimasi (`UC31`).
- **`<<extend>>`** dipakai bila use case hanya berjalan pada kondisi tertentu:
  - `UC5` bila ada data tamu dan pelaku setuju. `UC5` juga berasosiasi langsung dengan Pelaku UMKM karena dapat dipilih dari halaman Akun.
  - `UC17` pada `UC9`, `UC15`, `UC22`, dan `UC25` bila pelaku memilih peta.
  - `UC23` bila pelaku memilih alamat tersimpan sebagai titik awal.
  - `UC26` bila pelaku memilih ubah saat meninjau rencana.
  - `UC32` bila pelaku membuka navigasi dari hasil atau detail riwayat.
- `UC32a` dan `UC32b` adalah dua pilihan di dalam `UC32`. Tautan navigasi mengikuti urutan lokasi kunjungan. Rute panjang dibagi menjadi beberapa bagian, dan Google Maps dapat memilih jalan yang berbeda dari rute hasil optimasi.
