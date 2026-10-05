# Diagram Kelas Domain Konseptual

Diagram ini menggambarkan konsep domain, bukan kelas implementasi. Atribut memakai visibilitas `-` dan operasi domain publik memakai `+`.

```plantuml
@startuml
skinparam classAttributeIconSize 0
skinparam shadowing false
title Diagram Kelas Domain Konseptual

class Pengguna {
  - nama
  - email
}

class Pelanggan {
  - nama
  - alamat
  - telepon
  - catatan
  - koordinat
}

class AlamatTersimpan {
  - label
  - kategori
  - alamat
  - koordinat
}

class PengaturanKendaraan {
  - konsumsi
  - hargaPerLiter
  - jenisBahanBakar
  + aturKonsumsi()
  + aturHarga()
}

class RencanaKunjungan {
  - titikAwal
  - titikAkhir
  - status
  - pelangganTerpilih [0..*]
  - lokasiKunjungan [0..*] : hanya setelah optimasi
  - estimasi [0..1] : hanya setelah optimasi
  + tentukanTitikAwal()
  + pilihPelanggan()
  + tentukanTitikAkhir()
}

class "Lokasi Kunjungan" as LokasiKunjungan {
  - urutan
  - tipe
  - nama
  - alamat
  - koordinat
  - jarakSegmen
  - durasiSegmen
}

class RiwayatRencana {
  - waktuPembuatan
  - urutanSalinan
  - estimasiSalinan
  - konsumsiBBMSaatOptimasi
  - hargaBBMSaatOptimasi
  - /perkiraanTibaPerLokasi : detail riwayat saja
}

class CatatanImporTamu {
  - guestId
  - waktuImpor
  - ringkasanHasil
}

Pengguna "1" -- "0..*" Pelanggan : memiliki
Pengguna "1" -- "0..*" AlamatTersimpan : menyimpan
Pengguna "1" -- "0..1" PengaturanKendaraan : memiliki
Pengguna "1" -- "0..*" RencanaKunjungan : menyusun
Pengguna "1" -- "0..*" CatatanImporTamu : mencatat
RencanaKunjungan "1" *-- "0..*" LokasiKunjungan : hasil optimasi
RencanaKunjungan "1" -- "0..1" RiwayatRencana : diarsipkan sebagai salinan
Pelanggan "0..1" -- "0..*" LokasiKunjungan : data disalin

note right of RencanaKunjungan
  Draf menyimpan pilihan pelanggan.
  Lokasi kunjungan berurutan hanya terbentuk setelah optimasi.
end note

note right of RiwayatRencana
  Estimasi dan urutan merupakan
  salinan arsip. Perkiraan tiba
  diturunkan dari waktu pembuatan
  dan durasi segmen saat melihat
  detail riwayat; bukan jadwal.
end note
@enduml
```

Relasi ke Pelanggan pada Lokasi Kunjungan bersifat konseptual: data pelanggan disalin agar penghapusan data master tidak mengubah salinan rencana yang telah diarsipkan. Riwayat menyimpan salinan estimasi dan pengaturan bahan bakar saat rencana dibuat sehingga perubahan pengaturan kendaraan tidak mengubah arsip. Tanda `-` berarti atribut privat, `+` berarti operasi domain publik, dan `/` menandai atribut turunan. Notasi ini menyajikan konsep domain, bukan rancangan kelas implementasi.
