# Class Diagram

Class diagram ini adalah model domain konseptual. Diagram menggambarkan kelas, atribut, operasi, dan hubungan antarkelas, bukan susunan kode sumber satu per satu, karena logika optimasi diimplementasikan secara fungsional-prosedural. Notasi mengikuti Dennis, Wixom, dan Tegarden: `-` menandai atribut privat, `+` menandai operasi publik, dan setiap asosiasi diberi nama serta multiplisitas.

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
skinparam classAttributeIconSize 0
skinparam nodesep 110
skinparam ranksep 60
hide circle
title Class Diagram Konseptual - Aplikasi Rute Kunjungan

class Pengguna {
  - nama
  - email
  + siapkanProfil()
  + ambilProfil()
  + ubahProfil(nama)
}

class Pelanggan {
  - nama
  - alamat
  - telepon
  - catatan
  - koordinat
  + ambilDaftar()
  + ambil(id)
  + tambah(data)
  + ubah(data)
  + hapus(id)
  + cari(kataKunci)
}

class AlamatTersimpan {
  - label
  - kategori
  - alamat
  - koordinat
  + ambilDaftar()
  + ambil(id)
  + tambah(data)
  + ubah(data)
  + hapus(id)
}

class PengaturanKendaraan {
  - konsumsiKmPerLiter
  - hargaPerLiter
  - jenisBBM
  + ambil()
  + simpan(data)
  + hitungEstimasi(jarak)
}

class DrafRencana {
  - titikAwal
  - titikAkhir
  - modeTitikAkhir
  - langkahSaatIni
  + buat()
  + ambilAktif()
  + tentukanTitikAwal(titik)
  + pilihPelanggan(daftar)
  + tentukanTitikAkhir(titik)
  + periksaKelengkapan()
  + memuatPelanggan(id)
}

class RencanaKunjungan {
  - waktuDibuat
  - totalJarak
  - totalDurasi
  - estimasiBBM
  - estimasiBiaya
  - konsumsiSaatOptimasi
  - hargaSaatOptimasi
  - geometriRute
  - status
  + simpan(hasil)
  + ambilDaftar()
  + ambil(id)
  + hapus(daftarId)
  + hitungPerkiraanTiba()
  + buatTautanNavigasi(tujuan, moda)
}

class LokasiKunjungan {
  - urutan
  - tipe
  - nama
  - alamat
  - koordinat
  - jarakSegmen
  - durasiSegmen
}

class CatatanImporTamu {
  - idTamu
  - waktuImpor
  - sidikJariData
  - ringkasanHasil
  + periksa(idTamu)
  + catat(hasil)
}

Pengguna "1" -up- "0..*" AlamatTersimpan : menyimpan >
Pengguna "1" -up- "0..1" PengaturanKendaraan : mengatur >
Pengguna "1" -up- "0..*" CatatanImporTamu : mencatat >
Pengguna "1" -down- "0..*" Pelanggan : memiliki >
Pengguna "1" -down- "0..*" RencanaKunjungan : memiliki >

Pelanggan "0..50" -down- "0..*" DrafRencana : < memilih
RencanaKunjungan "1" *-down- "3..*" LokasiKunjungan : terdiri atas >
@enduml
```

## Penjelasan Kelas

| Kelas | Peran |
| --- | --- |
| `Pengguna` | Pemilik data. Pada mode akun, identitas berasal dari layanan autentikasi. Pada mode tamu, data dimiliki oleh perangkat. |
| `Pelanggan` | Data master tujuan kunjungan beserta koordinatnya. |
| `AlamatTersimpan` | Lokasi yang sering dipakai, seperti rumah, toko, atau gudang, untuk titik awal atau titik akhir. |
| `PengaturanKendaraan` | Konsumsi dan harga BBM untuk menghitung estimasi. Paling banyak satu per pengguna. Bila belum diisi, sistem memakai nilai bawaan. |
| `DrafRencana` | Rencana yang sedang disusun pada langkah 1–4: titik awal, pelanggan terpilih (1–50), titik akhir, dan langkah terakhir yang dicapai. Draf disimpan sementara di perangkat dan tidak masuk basis data. Draf yang belum selesai dapat dilanjutkan dari Beranda. |
| `RencanaKunjungan` | Hasil optimasi yang disimpan dan ditampilkan sebagai riwayat. Kelas ini menyimpan salinan konsumsi dan harga BBM saat optimasi sehingga perubahan pengaturan tidak mengubah riwayat. |
| `LokasiKunjungan` | Urutan lokasi dalam satu rencana: titik awal, pelanggan, dan titik akhir, sehingga minimal tiga lokasi. Nama, alamat, dan koordinat disalin agar riwayat tetap utuh walaupun pelanggan diubah atau dihapus. |
| `CatatanImporTamu` | Catatan penyalinan data tamu ke akun agar data yang sama tidak disalin dua kali. |

## Penjelasan Hubungan

- Diagram dirancang tanpa ketergantungan melingkar (*cyclic dependency*). Setiap kelas terhubung ke `Pengguna` melalui tepat satu jalur asosiasi, sehingga tidak ada asosiasi yang membentuk lingkaran tertutup.
- `RencanaKunjungan` dan `LokasiKunjungan` dihubungkan dengan **komposisi** karena lokasi kunjungan tidak memiliki arti tanpa rencananya dan ikut terhapus bersama rencana.
- `DrafRencana` memilih paling banyak 50 pelanggan. Draf tidak dihubungkan langsung ke `Pengguna` karena draf hanya disimpan sementara di perangkat, sehingga kepemilikannya mengikuti pelanggan yang dipilih.
- Perubahan `DrafRencana` menjadi `RencanaKunjungan` adalah proses optimasi, bukan hubungan data, sehingga digambarkan pada *sequence diagram* melalui `:Layanan Optimasi`. Setiap optimasi yang berhasil menghasilkan satu `RencanaKunjungan` baru.
- `LokasiKunjungan` tidak dihubungkan ke `Pelanggan` karena nama, alamat, dan koordinat pelanggan **disalin** ke lokasi saat rencana disimpan. Dengan begitu, riwayat tetap utuh walaupun data pelanggan diubah atau dihapus.
