# Entity Relationship Diagram (ERD)

ERD ini menggambarkan data akun yang disimpan. Draf perencanaan dikelola terpisah. Rencana hasil optimasi disimpan bersama urutan lokasi kunjungannya.

```plantuml
@startuml
skinparam linetype ortho
title ERD — Data Esensial Rute Kunjungan

entity "Pengguna" as Pengguna {
  * id <<PK>>
  --
  nama
  email
}

entity "Pelanggan" as Pelanggan {
  * id <<PK>>
  --
  * userId <<FK>>
  nama
  alamat
  telepon
  catatan
  koordinat
}

entity "Alamat Tersimpan" as Alamat {
  * id <<PK>>
  --
  * userId <<FK>>
  label
  kategori
  alamat
  koordinat
}

entity "Pengaturan Kendaraan" as Pengaturan {
  * id <<PK>>
  --
  * userId <<FK, unik per pengguna>>
  konsumsi
  hargaPerLiter
  jenisBahanBakar
}

entity "Rencana Kunjungan" as Rencana {
  * id <<PK>>
  --
  * userId <<FK>>
  waktuBuat
  titikAwal
  titikAkhir
  totalJarak
  totalDurasi
  geometriRute
  konsumsiSnapshot
  hargaPerLiterSnapshot
  estimasiBBM
  estimasiBiaya
  status
}

entity "Lokasi Kunjungan" as Lokasi {
  * id <<PK>>
  --
  * routePlanId <<FK>>
  urutan
  tipe
  nama
  alamat
  koordinat
  jarakSegmen
  durasiSegmen
  referensiPelanggan (opsional, bukan FK)
}

entity "Catatan Impor Tamu" as Impor {
  * id <<PK>>
  --
  * userId <<FK>>
  guestId
  waktuImpor
  ringkasanHasil
}

Pengguna ||--o{ Pelanggan
Pengguna ||--o{ Alamat
Pengguna ||--o| Pengaturan
Pengguna ||--o{ Rencana
Pengguna ||--o{ Impor
Rencana ||--o{ Lokasi

legend right
  PK = kunci primer
  FK = kunci asing
  * = wajib
endlegend
@enduml
```

Identitas pengguna berasal dari layanan autentikasi; tidak ada relasi FK ke tabel autentikasi. `referensiPelanggan` pada Lokasi Kunjungan adalah salinan identitas opsional, bukan FK; data arsip tetap utuh jika Pelanggan dihapus. Rencana hasil optimasi memiliki urutan lokasi kunjungan yang mencakup titik awal, pelanggan, dan titik akhir. Catatan penyalinan data tamu unik untuk kombinasi pengguna dan identitas tamu agar penyalinan yang sama tidak diulang. Data tamu yang disalin atas persetujuan tetap ada di perangkat; draf aktif tidak disalin dan pengaturan akun yang sudah ada dipertahankan.

Hubungan Pengaturan Kendaraan dengan Pengguna bersifat opsional satu-per-pengguna. Geometri, lokasi kunjungan, estimasi, serta salinan konsumsi dan harga bahan bakar saat optimasi merupakan bagian dari rencana hasil. Perubahan pengaturan kendaraan tidak mengubah arsip.
