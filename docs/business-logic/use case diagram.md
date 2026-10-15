# Use Case Diagram

Ringkasan tujuan pengguna disajikan dalam beberapa diagram terpisah agar tetap terbaca. Diagram ikhtisar menampilkan batas sistem dan kelompok fungsional; diagram rinci menguraikan setiap kelompok tanpa mengulang semua relasi dalam satu gambar.

## Peta Cakupan

- **Ikhtisar:** Batas sistem dan paket fungsional
- **Grup A — Akses:** UC1, UC2, UC3, UC6, UC4, UC5
- **Grup B1 — Pelanggan:** UC7–UC12 dengan penggunaan UC17 yang sama
- **Grup B2 — Alamat:** UC13–UC16 dengan penggunaan UC17 yang sama
- **Grup B3 — Profil dan Pengaturan:** UC18–UC21
- **Grup C — Inti Pembuatan Rute:** UC22, UC24, UC25, UC27, UC30
- **Rincian C1a — Penentuan Lokasi Awal dan Akhir:** UC17, UC22, UC23, UC25
- **Rincian C1b — Pelanggan, Peninjauan, dan Optimasi:** UC24, UC26–UC29
- **Grup C2 — Hasil, Navigasi & Riwayat:** UC30–UC35 (termasuk UC32a navigasi satu tujuan dan UC32b salin rute bertahap sebagai bagian dari UC32)

Semua diagram mempertahankan ID UC1–UC35, serta aktor `Pelaku UMKM` dan eksternal `Layanan Peta` pada konteks yang relevan.

### Ikhtisar — Batas Sistem dan Paket

```plantuml
@startuml
left to right direction
skinparam packageStyle rectangle

actor "Pelaku UMKM" as Pelaku
actor "Layanan Peta" as Peta

rectangle "Aplikasi Rute Kunjungan" {
  package "Akses" as PkgAkses
  package "Data Master" as PkgMaster
  package "Preferensi & Profil" as PkgProfil
  package "Pembuatan Rute Kunjungan" as PkgRencana
  package "Hasil, Navigasi & Riwayat" as PkgRiwayat
}

Pelaku --> PkgAkses
Pelaku --> PkgMaster
Pelaku --> PkgProfil
Pelaku --> PkgRencana
Pelaku --> PkgRiwayat

Peta --> PkgMaster : mendukung penentuan lokasi
Peta --> PkgRencana : mendukung perolehan jarak jalan

note right of PkgAkses
  UC1 Tamu, UC2 Daftar, UC3 Masuk,
  UC6 Keluar, UC4 Pemulihan,
  UC5 Salin Data Tamu
end note

note right of PkgMaster
  UC7-UC12 Pelanggan
  UC13-UC16 Alamat
  UC17 Lokasi di Peta
end note

note right of PkgRencana
  UC22, UC24, UC25, UC27, UC30 inti
  UC17, UC23, UC26, UC28-UC29 rincian
end note

note right of PkgRiwayat
  UC31-UC35 rincian hasil dan riwayat
  UC32a-UC32b bagian dari UC32
end note
@enduml
```

### Grup A — Akses

```plantuml
@startuml
left to right direction
skinparam packageStyle rectangle

actor "Pelaku UMKM" as Pelaku

rectangle "Akses" {
  usecase "UC1 Menggunakan Aplikasi sebagai Tamu" as UC1
  usecase "UC2 Mendaftar Akun" as UC2
  usecase "UC3 Masuk ke Akun" as UC3
  usecase "UC6 Keluar dari Akun" as UC6
  usecase "UC4 Memulihkan Kata Sandi" as UC4
  usecase "UC5 Menyalin Data Tamu ke Akun" as UC5
}

Pelaku --> UC1
Pelaku --> UC2
Pelaku --> UC3
Pelaku --> UC6
Pelaku --> UC4

UC5 ..> UC2 : <<extend>> : bila ada data tamu dan disetujui
UC5 ..> UC3 : <<extend>> : bila ada data tamu dan disetujui

  note right of UC5
  Penyalinan data tamu memerlukan
  persetujuan pengguna.
end note

note right of UC1
  Data tamu dikelola lokal
  pada perangkat
end note
@enduml
```

### Grup B1 — Pelanggan

```plantuml
@startuml
left to right direction
skinparam packageStyle rectangle

actor "Pelaku UMKM" as Pelaku
actor "Layanan Peta" as Peta

rectangle "Pelanggan" {
  usecase "UC7 Melihat Daftar Pelanggan" as UC7
  usecase "UC8 Menambah Pelanggan" as UC8
  usecase "UC9 Mengubah Data Pelanggan" as UC9
  usecase "UC10 Menghapus Pelanggan" as UC10
  usecase "UC11 Melihat Detail Pelanggan" as UC11
  usecase "UC12 Mencari Pelanggan" as UC12
  usecase "UC17 Menentukan Lokasi di Peta" as UC17
}

Pelaku --> UC7
Pelaku --> UC8
Pelaku --> UC9
Pelaku --> UC10
Pelaku --> UC11
Pelaku --> UC12

Peta --> UC17

UC8 ..> UC17 : <<include>>
UC17 ..> UC9 : <<extend>> : bila mengubah lokasi

note right of UC9
  Dapat merubah teks saja
  tanpa perlu mengubah lokasi
end note

@enduml
```

### Grup B2 — Alamat

```plantuml
@startuml
left to right direction
skinparam packageStyle rectangle

actor "Pelaku UMKM" as Pelaku
actor "Layanan Peta" as Peta

rectangle "Alamat Tersimpan" {
  usecase "UC13 Melihat Daftar Alamat Tersimpan" as UC13
  usecase "UC14 Menambah Alamat Tersimpan" as UC14
  usecase "UC15 Mengubah Alamat Tersimpan" as UC15
  usecase "UC16 Menghapus Alamat Tersimpan" as UC16
  usecase "UC17 Menentukan Lokasi di Peta" as UC17
}

Pelaku --> UC13
Pelaku --> UC14
Pelaku --> UC15
Pelaku --> UC16

Peta --> UC17

UC14 ..> UC17 : <<include>>
UC17 ..> UC15 : <<extend>> : bila mengubah lokasi

@enduml
```

### Grup B3 — Profil dan Pengaturan

```plantuml
@startuml
left to right direction
skinparam packageStyle rectangle

actor "Pelaku UMKM" as Pelaku

rectangle "Profil & Pengaturan" {
  usecase "UC18 Atur Konsumsi BBM" as UC18
  usecase "UC19 Atur Harga BBM per Liter" as UC19
  usecase "UC20 Melihat Profil" as UC20
  usecase "UC21 Mengubah Profil" as UC21
}

Pelaku --> UC18
Pelaku --> UC19
Pelaku --> UC20
Pelaku --> UC21
@enduml
```

### Grup C — Inti Pembuatan Rute

```plantuml
@startuml
left to right direction

actor "Pelaku UMKM" as Pelaku

rectangle "Pembuatan Rute Kunjungan" {
  usecase "UC30 Melihat Hasil Rute Optimal" as UC30
  usecase "UC27 Meninjau dan Mengonfirmasi Rencana" as UC27
  usecase "UC25 Menentukan Titik Akhir" as UC25
  usecase "UC24 Memilih Pelanggan untuk Rencana" as UC24
  usecase "UC22 Menentukan Titik Awal Perjalanan" as UC22
}

Pelaku --> UC22
Pelaku --> UC24
Pelaku --> UC25
Pelaku --> UC27
Pelaku --> UC30
@enduml
```

### Grup C1a — Penentuan Lokasi Awal dan Akhir

```plantuml
@startuml
left to right direction
skinparam packageStyle rectangle

actor "Pelaku UMKM" as Pelaku
actor "Layanan Peta" as Peta

rectangle "Titik Awal dan Akhir" {
  usecase "UC22 Menentukan Titik Awal Perjalanan" as UC22
  usecase "UC23 Memilih Alamat Tersimpan sebagai Titik Awal" as UC23
  usecase "UC25 Menentukan Titik Akhir" as UC25
  usecase "UC17 Menentukan Lokasi di Peta" as UC17
}

Pelaku --> UC22
Pelaku --> UC25
Pelaku --> UC17

Peta --> UC17

UC23 ..> UC22 : <<extend>> : memilih alamat tersimpan
UC17 ..> UC22 : <<extend>> : memilih lokasi di peta
UC17 ..> UC25 : <<extend>> : memilih lokasi di peta

@enduml
```

### Grup C1b — Pelanggan, Peninjauan, dan Optimasi

```plantuml
@startuml
top to bottom direction

actor "Pelaku UMKM" as Pelaku
actor "Layanan Peta" as Peta

rectangle "Pelanggan, Peninjauan, dan Optimasi" {
  usecase "UC24 Memilih Pelanggan untuk Rencana" as UC24
  usecase "UC26 Mengubah Rencana Kunjungan" as UC26
  usecase "UC27 Meninjau dan Mengonfirmasi Rencana" as UC27
  usecase "UC28 Mengoptimalkan Rute" as UC28
  usecase "UC29 Memperoleh Data Jarak dan Durasi Jalan" as UC29
}

Pelaku -right-> UC24
Pelaku -right-> UC27
Peta --> UC29

UC26 ..> UC27 : <<extend>>\nbila memilih ubah
UC27 ..> UC28 : <<include>>
UC28 ..> UC29 : <<include>>
@enduml
```

### Grup C2 — Hasil, Navigasi, dan Riwayat

```plantuml
@startuml
left to right direction
skinparam packageStyle rectangle

actor "Pelaku UMKM" as Pelaku

rectangle "Hasil, Navigasi & Riwayat" {
  package "Hasil" {
    usecase "UC30 Melihat Hasil Rute Optimal" as UC30
    usecase "UC31 Menampilkan Estimasi (BBM/biaya/waktu)" as UC31
    usecase "UC32 Membuka Rute di Navigasi Eksternal" as UC32
    usecase "UC32a Menavigasi Satu Tujuan" as UC32a
    usecase "UC32b Menyalin Tautan Rute Bertahap" as UC32b
  }
  package "Riwayat" {
    usecase "UC33 Melihat Riwayat" as UC33
    usecase "UC34 Melihat Detail Riwayat" as UC34
    usecase "UC35 Menghapus Riwayat" as UC35
  }
}

Pelaku --> UC30
Pelaku --> UC33
Pelaku --> UC34
Pelaku --> UC35

UC30 ..> UC31 : <<include>>
UC30 <.. UC32 : <<extend>>
UC32 <.. UC32a : <<extend>> : navigasi satu tujuan
UC32 <.. UC32b : <<extend>> : salin rute bertahap
UC34 <.. UC32 : <<extend>>
@enduml
```

Optimasi mencari urutan kunjungan terbaik yang ditemukan. Tautan navigasi mengikuti urutan kunjungan; rute panjang dapat dibagi menjadi beberapa bagian, dan peta eksternal dapat memilih jalan berbeda dari OSRM.

## Penjelasan

- **Aktor Pelaku UMKM** adalah pengguna utama dengan tujuan bisnis yang jelas pada setiap use case.
- **Layanan Peta** adalah aktor sekunder eksternal yang mendukung `UC17 Menentukan Lokasi di Peta` dan `UC29 Memperoleh Data Jarak dan Durasi Jalan`; UC17 yang sama digunakan pada Grup B1, B2, dan C1a.
- **Include** menandakan penggunaan wajib yang dapat dipakai ulang; **Extend** menandakan perilaku opsional bersyarat dengan kondisi yang ditulis pada garis.
- Data tamu tersimpan yang disalin mencakup pelanggan, alamat, riwayat, dan pengaturan hanya jika akun belum memiliki pengaturan. Draf aktif tidak disalin dan data asal tetap ada.
- **Grup C — Inti Pembuatan Rute** merangkum lima tujuan utama pengguna tanpa panah kronologis. C1a dan C1b menguraikan pilihan lokasi serta proses pelanggan, peninjauan, dan optimasi; C2 merinci hasil, navigasi, dan riwayat sebagai fungsi pendukung.
- `UC32a` dan `UC32b` adalah bagian dari `UC32 Membuka Rute di Navigasi Eksternal`; `UC32` memperluas `UC30`/`UC34`, sementara `UC32a`/`UC32b` memperluas `UC32`. Tautan mengikuti urutan semua lokasi kunjungan; rute panjang dibagi menjadi beberapa bagian, dan Google Maps dapat memilih jalan berbeda dari rute hasil optimasi.
- `UC5 Menyalin Data Tamu` memperluas `UC2`/`UC3` secara opsional bila ada data tamu dan disetujui.
