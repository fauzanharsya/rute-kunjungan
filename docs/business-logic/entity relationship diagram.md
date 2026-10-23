# Entity Relationship Diagram (ERD)

ERD menggambarkan data akun yang disimpan di basis data PostgreSQL. Notasi yang digunakan adalah *crow's foot*: `||` berarti tepat satu, `o|` berarti nol atau satu, dan `o{` berarti nol atau banyak. Nama tabel fisik ditulis di bawah nama entitas. Draf rencana dan data mode tamu tidak masuk basis data karena disimpan di perangkat.

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
skinparam linetype ortho
skinparam nodesep 130
skinparam ranksep 70
hide circle
title ERD - Aplikasi Rute Kunjungan

entity "Pengguna\n<size:10>user_profiles</size>" as Pengguna {
  * id <<PK>>
  --
  * nama
  * email
  * waktuDibuat
}

entity "Pelanggan\n<size:10>customers</size>" as Pelanggan {
  * id <<PK>>
  --
  * idPengguna <<FK>>
  * nama
  * alamat
  telepon
  catatan
  * latitude
  * longitude
}

entity "Alamat Tersimpan\n<size:10>saved_addresses</size>" as Alamat {
  * id <<PK>>
  --
  * idPengguna <<FK>>
  * label
  kategori
  * alamat
  * latitude
  * longitude
}

entity "Pengaturan Kendaraan\n<size:10>vehicle_fuel_settings</size>" as Pengaturan {
  * id <<PK>>
  --
  * idPengguna <<FK, unik>>
  * konsumsiKmPerLiter
  * hargaPerLiter
  jenisBBM
}

entity "Rencana Kunjungan\n<size:10>route_plans</size>" as Rencana {
  * id <<PK>>
  --
  * idPengguna <<FK>>
  * waktuDibuat
  * titikAwal (label, alamat, koordinat)
  * titikAkhir (label, alamat, koordinat)
  * totalJarak
  * totalDurasi
  * estimasiBBM
  * estimasiBiaya
  * konsumsiSaatOptimasi
  * hargaSaatOptimasi
  geometriRute
  * status
}

entity "Lokasi Kunjungan\n<size:10>route_stop_snapshots</size>" as Lokasi {
  * id <<PK>>
  --
  * idRencana <<FK>>
  * urutan
  * tipe
  idPelanggan
  * nama
  * alamat
  * latitude
  * longitude
  jarakSegmen
  durasiSegmen
}

entity "Catatan Impor Tamu\n<size:10>guest_import_receipts</size>" as Impor {
  * id <<PK>>
  --
  * idPengguna <<FK>>
  * idTamu
  * sidikJariData
  * ringkasanHasil
  * waktuImpor
}

Alamat }o-down-|| Pengguna : menyimpan
Pengaturan |o-down-|| Pengguna : mengatur
Pengguna ||-left-o{ Pelanggan : memiliki
Pengguna ||-right-o{ Impor : mencatat
Pengguna ||-down-o{ Rencana : memiliki
Rencana ||-right-o{ Lokasi : terdiri atas

legend right
  PK = kunci primer
  FK = kunci asing
  * = wajib diisi
endlegend
@enduml
```

## Penjelasan Entitas

1. **Pengguna** menyimpan profil akun. Identitas dan kata sandi dikelola layanan autentikasi, sehingga basis data aplikasi tidak menyimpan kata sandi.
2. **Pelanggan** menyimpan data master tujuan kunjungan milik pengguna. Telepon dan catatan bersifat opsional.
3. **Alamat Tersimpan** menyimpan lokasi yang sering dipakai, seperti rumah, toko, atau gudang. Kategori bersifat opsional.
4. **Pengaturan Kendaraan** menyimpan konsumsi dan harga BBM. Kunci asing `idPengguna` bersifat unik sehingga setiap pengguna memiliki paling banyak satu pengaturan. Konsumsi harus lebih dari nol, sedangkan harga boleh nol.
5. **Rencana Kunjungan** menyimpan hasil optimasi yang tampil sebagai riwayat: titik awal dan titik akhir, total jarak dan durasi, estimasi BBM dan biaya, salinan pengaturan BBM saat optimasi, serta geometri rute. Status menandakan bahwa hasil sudah tersimpan, bukan bahwa kunjungan sudah dilakukan.
6. **Lokasi Kunjungan** menyimpan urutan lokasi dalam satu rencana, termasuk titik awal, pelanggan, dan titik akhir, beserta jarak dan durasi dari lokasi sebelumnya. `idPelanggan` hanya rujukan opsional, bukan kunci asing, sehingga riwayat tetap utuh walaupun pelanggan dihapus.
7. **Catatan Impor Tamu** mencatat penyalinan data tamu ke akun. Kombinasi `idPengguna` dan `idTamu` bersifat unik, dan sidik jari data dipakai untuk mengenali perubahan data tamu sejak penyalinan sebelumnya.

## Penjelasan Relasi

- Satu pengguna memiliki nol atau banyak pelanggan, alamat tersimpan, rencana kunjungan, dan catatan impor, serta nol atau satu pengaturan kendaraan.
- Satu rencana kunjungan terdiri atas banyak lokasi kunjungan. Bila rencana dihapus, lokasi kunjungannya ikut terhapus.
- Bila akun pengguna dihapus, seluruh data milik pengguna ikut terhapus.
- Perubahan data pelanggan, alamat tersimpan, atau pengaturan kendaraan tidak mengubah rencana yang sudah tersimpan, karena data yang dibutuhkan telah disalin ke rencana.
