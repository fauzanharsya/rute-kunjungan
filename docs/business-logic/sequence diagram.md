# Sequence Diagram

Sequence diagram menggambarkan urutan pesan antarobjek pada skenario setiap use case. Notasi mengikuti Dennis, Wixom, dan Tegarden:

- Objek ditulis sebagai `:NamaKelas` dan digarisbawahi. Objek entitas memakai kelas pada class diagram (`Pelanggan`, `AlamatTersimpan`, `PengaturanKendaraan`, `DrafRencana`, `RencanaKunjungan`, `Pengguna`, `CatatanImporTamu`) agar model perilaku seimbang dengan model struktural.
- Objek `:Halaman ...` adalah antarmuka yang dilihat pelaku. Objek `:Layanan ...`, `:Modul ACO`, `:Penyimpanan Perangkat`, dan `:Google Maps` adalah layanan pendukung.
- Panah penuh adalah pesan pemanggilan operasi, panah putus-putus adalah pesan balasan, dan kotak sempit pada garis hidup adalah *execution occurrence* (objek sedang aktif).
- Fragmen `alt` memodelkan percabangan, `opt` memodelkan langkah opsional, `loop` memodelkan pengulangan, dan `ref` merujuk ke sequence diagram use case lain agar diagram tidak berulang.

Pada mode tamu, objek entitas menyimpan data di perangkat. Pada mode akun, objek entitas menyimpan data di server.

---

### UC1 — Menggunakan Aplikasi sebagai Tamu

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
skinparam sequenceReferenceBackgroundColor white
hide footbox
autonumber
title UC1 - Menggunakan Aplikasi sebagai Tamu
actor "Pelaku UMKM" as P
participant "__:Halaman Awal__" as UI
participant "__:Penyimpanan Perangkat__" as D

P -> UI : bukaAplikasi()
activate UI
UI --> P : pilihan masuk, daftar, atau tamu
deactivate UI
P -> UI : lanjutSebagaiTamu()
activate UI
UI --> P : penjelasan data tersimpan di perangkat
deactivate UI
P -> UI : setujui()
activate UI
UI -> D : siapkanRuangKerjaTamu()
activate D
alt penyimpanan tersedia
  D --> UI : ruang kerja siap
  UI --> P : Beranda
else penyimpanan tidak tersedia
  D --> UI : gagal
  UI --> P : informasi keterbatasan
end
deactivate D
deactivate UI
@enduml
```

### UC2 — Mendaftar Akun

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
skinparam sequenceReferenceBackgroundColor white
hide footbox
autonumber
title UC2 - Mendaftar Akun
actor "Pelaku UMKM" as P
participant "__:Halaman Daftar__" as UI
participant "__:Layanan Autentikasi__" as Auth
participant "__:Pengguna__" as Pg

P -> UI : pilihDaftar()
activate UI
UI --> P : formulir pendaftaran
deactivate UI
P -> UI : daftar(nama, email, kataSandi)
activate UI
UI -> UI : validasi(data)
alt data tidak valid
  UI --> P : pesan perbaikan
else data valid
  UI -> Auth : daftarAkun(email, kataSandi)
  activate Auth
  alt email sudah terdaftar
    Auth --> UI : respons tanpa akun baru
    UI --> P : pesan untuk memeriksa email
  else berhasil
    Auth --> UI : akun dibuat
    deactivate Auth
    opt perlu verifikasi email
      Auth -->> P : email tautan verifikasi
      P -> Auth : bukaTautanVerifikasi()
    end
    UI -> Pg : siapkanProfil(nama, email)
    activate Pg
    Pg --> UI : profil
    deactivate Pg
    opt ada data tamu di perangkat
      ref over P, UI : UC5 Menyalin Data Tamu ke Akun
    end
    UI --> P : Beranda
  end
end
deactivate UI
@enduml
```

### UC3 — Masuk ke Akun

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
skinparam sequenceReferenceBackgroundColor white
hide footbox
autonumber
title UC3 - Masuk ke Akun
actor "Pelaku UMKM" as P
participant "__:Halaman Masuk__" as UI
participant "__:Layanan Autentikasi__" as Auth
participant "__:Pengguna__" as Pg

P -> UI : pilihMasuk()
activate UI
UI --> P : formulir masuk dan pilihan Google
deactivate UI
alt email dan kata sandi
  P -> UI : masuk(email, kataSandi)
  activate UI
  UI -> Auth : verifikasi(email, kataSandi)
  activate Auth
else Google
  P -> UI : masukDenganGoogle()
  UI -> Auth : mintaOtorisasiGoogle()
  Auth --> P : halaman persetujuan Google
  P -> Auth : setujui()
end
alt berhasil
  Auth --> UI : sesi aktif
  UI -> Pg : ambilProfil()
  activate Pg
  Pg --> UI : profil
  deactivate Pg
  opt ada data tamu di perangkat
    ref over P, UI : UC5 Menyalin Data Tamu ke Akun
  end
  UI --> P : Beranda
else gagal
  Auth --> UI : verifikasi gagal
  deactivate Auth
  UI --> P : pesan kegagalan
end
deactivate UI
@enduml
```

### UC4 — Memulihkan Kata Sandi

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
skinparam sequenceReferenceBackgroundColor white
hide footbox
autonumber
title UC4 - Memulihkan Kata Sandi
actor "Pelaku UMKM" as P
participant "__:Halaman Pemulihan__" as UI
participant "__:Layanan Autentikasi__" as Auth

P -> UI : pilihLupaKataSandi()
activate UI
UI --> P : formulir email
deactivate UI
P -> UI : kirim(email)
activate UI
UI -> Auth : kirimTautanPemulihan(email)
activate Auth
Auth --> UI : permintaan diterima
deactivate Auth
UI --> P : konfirmasi netral
deactivate UI
Auth -->> P : email tautan pemulihan
P -> UI : bukaTautan(token)
activate UI
UI -> Auth : periksaTautan(token)
activate Auth
alt tautan valid
  Auth --> UI : valid
  UI --> P : formulir kata sandi baru
  P -> UI : simpan(kataSandiBaru)
  UI -> Auth : perbaruiKataSandi(kataSandiBaru)
  Auth --> UI : berhasil
  UI --> P : konfirmasi berhasil
else tautan kedaluwarsa atau tidak valid
  Auth --> UI : tidak valid
  UI --> P : pesan dan tawaran tautan baru
end
deactivate Auth
deactivate UI
@enduml
```

### UC5 — Menyalin Data Tamu ke Akun

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
skinparam sequenceReferenceBackgroundColor white
hide footbox
autonumber
title UC5 - Menyalin Data Tamu ke Akun
actor "Pelaku UMKM" as P
participant "__:Halaman Akun__" as A
participant "__:Dialog Penyalinan__" as UI
participant "__:Penyimpanan Perangkat__" as D
participant "__:Layanan Impor Tamu__" as S
participant "__:CatatanImporTamu__" as C

note over A, UI
  Bila data tamu sudah disalin ke akun ini, Halaman Akun
  menampilkan tanggal penyalinan dan penyalinan tidak ditawarkan.
end note
opt dari menu Impor Data Tamu
  P -> A : pilihImporDataTamu()
  activate A
  A -> UI : buka()
  deactivate A
end
activate UI
UI -> D : bacaDataTamu()
activate D
D --> UI : data tamu
deactivate D
UI --> P : tawaran penyalinan
alt menolak
  P -> UI : tolak()
  UI -> D : catatPenolakan(tandaData)
  activate D
  D --> UI : tercatat
  deactivate D
  UI --> P : data tamu tetap terpisah
else menyetujui
  P -> UI : setujui()
  UI -> S : imporDataTamu(idTamu, data)
  activate S
  S -> C : periksa(idTamu)
  activate C
  C --> S : status penyalinan
  deactivate C
  alt belum pernah disalin
    S -> S : salinPelangganAlamatRiwayat()
    S -> S : salinPengaturanBilaBelumAda()
    S -> C : catat(hasil)
    activate C
    C --> S : tercatat
    deactivate C
    S --> UI : ringkasan hasil
    UI --> P : konfirmasi berhasil
  else sudah disalin, data sama
    S --> UI : hasil sebelumnya
    UI --> P : informasi data sudah disalin
  end
  deactivate S
end
deactivate UI
@enduml
```

Draf rencana yang sedang aktif tidak ikut disalin. Data tamu tetap ada di perangkat. Penolakan dicatat bersama tanda data tamu, sehingga penawaran otomatis setelah masuk baru muncul lagi bila data tamu berubah.

### UC6 — Keluar dari Akun

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
skinparam sequenceReferenceBackgroundColor white
hide footbox
autonumber
title UC6 - Keluar dari Akun
actor "Pelaku UMKM" as P
participant "__:Halaman Profil__" as UI
participant "__:Penyimpanan Perangkat__" as D
participant "__:Layanan Autentikasi__" as Auth

P -> UI : pilihKeluar()
activate UI
UI --> P : permintaan konfirmasi
deactivate UI
P -> UI : konfirmasi()
activate UI
alt mode tamu
  UI -> D : hapusDataTamu()
  activate D
  D --> UI : selesai
  deactivate D
  UI --> P : halaman awal
else mode akun
  UI -> Auth : akhiriSesi()
  activate Auth
  alt berhasil atau server tidak terjangkau
    Auth --> UI : sesi di perangkat berakhir
    UI --> P : halaman awal
  else gagal
    Auth --> UI : gagal, sesi tetap aktif
    UI --> P : pesan dan tombol coba lagi
  end
  deactivate Auth
end
deactivate UI
@enduml
```

### UC7 dan UC12 — Melihat Daftar dan Mencari Pelanggan

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
skinparam sequenceReferenceBackgroundColor white
hide footbox
autonumber
title UC7, UC12 - Melihat Daftar dan Mencari Pelanggan
actor "Pelaku UMKM" as P
participant "__:Halaman Pelanggan__" as UI
participant "__:Pelanggan__" as E

P -> UI : bukaDaftarPelanggan()
activate UI
UI -> E : ambilDaftar()
activate E
E --> UI : daftar pelanggan
deactivate E
alt daftar kosong
  UI --> P : ajakan menambah pelanggan
else ada pelanggan
  UI --> P : daftar pelanggan dan kolom pencarian
  loop setiap kata kunci diketik (UC12)
    P -> UI : cari(kataKunci)
    UI -> E : cari(kataKunci)
    activate E
    E --> UI : pelanggan yang cocok
    deactivate E
    UI --> P : daftar tersaring
  end
end
deactivate UI
@enduml
```

### UC8 — Menambah Pelanggan

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
skinparam sequenceReferenceBackgroundColor white
hide footbox
autonumber
title UC8 - Menambah Pelanggan
actor "Pelaku UMKM" as P
participant "__:Halaman Pelanggan__" as UI
participant "__:Pelanggan__" as E

P -> UI : pilihTambahPelanggan()
activate UI
ref over P, UI : UC17 Menentukan Lokasi di Peta
UI --> P : formulir terisi alamat dan pratinjau lokasi
deactivate UI
P -> UI : simpan(nama, alamat, telepon, catatan)
activate UI
UI -> UI : validasi(data)
alt data tidak lengkap
  UI --> P : pesan perbaikan
else data lengkap
  UI -> E : tambah(data)
  activate E
  E --> UI : pelanggan baru
  deactivate E
  UI --> P : daftar pelanggan terbaru
end
deactivate UI
@enduml
```

Bila dipanggil dari pemilihan pelanggan (UC24), pelanggan baru langsung terpilih pada draf rencana.

### UC9 — Mengubah Data Pelanggan

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
skinparam sequenceReferenceBackgroundColor white
hide footbox
autonumber
title UC9 - Mengubah Data Pelanggan
actor "Pelaku UMKM" as P
participant "__:Halaman Pelanggan__" as UI
participant "__:Pelanggan__" as E

P -> UI : pilihUbah(idPelanggan)
activate UI
UI -> E : ambil(idPelanggan)
activate E
E --> UI : data pelanggan
deactivate E
UI --> P : formulir terisi dan pratinjau lokasi
deactivate UI
P -> UI : ubahData(nama, alamat, telepon, catatan)
activate UI
opt ubah lokasi
  ref over P, UI : UC17 Menentukan Lokasi di Peta
end
P -> UI : simpan()
UI -> UI : validasi(data)
alt data tidak lengkap
  UI --> P : pesan perbaikan
else data lengkap
  UI -> E : ubah(data)
  activate E
  E --> UI : pelanggan diperbarui
  deactivate E
  UI --> P : detail pelanggan terbaru
end
deactivate UI
@enduml
```

### UC10 — Menghapus Pelanggan

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
skinparam sequenceReferenceBackgroundColor white
hide footbox
autonumber
title UC10 - Menghapus Pelanggan
actor "Pelaku UMKM" as P
participant "__:Halaman Pelanggan__" as UI
participant "__:DrafRencana__" as Dr
participant "__:Pelanggan__" as E

P -> UI : pilihHapus(idPelanggan)
activate UI
UI --> P : permintaan konfirmasi
deactivate UI
P -> UI : konfirmasi()
activate UI
opt mode tamu
  UI -> Dr : memuatPelanggan(idPelanggan)
  activate Dr
  Dr --> UI : status terpilih
  deactivate Dr
end
alt mode tamu dan pelanggan ada di draf aktif
  UI --> P : penolakan dan penjelasan
else dapat dihapus
  UI -> E : hapus(idPelanggan)
  activate E
  E --> UI : terhapus
  deactivate E
  UI --> P : daftar pelanggan terbaru
end
deactivate UI
@enduml
```

Salinan data pelanggan pada riwayat tidak ikut terhapus.

### UC11 — Melihat Detail Pelanggan

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
skinparam sequenceReferenceBackgroundColor white
hide footbox
autonumber
title UC11 - Melihat Detail Pelanggan
actor "Pelaku UMKM" as P
participant "__:Halaman Pelanggan__" as UI
participant "__:Pelanggan__" as E

P -> UI : pilihPelanggan(idPelanggan)
activate UI
UI -> E : ambil(idPelanggan)
activate E
alt ditemukan
  E --> UI : data pelanggan
  UI --> P : detail, pratinjau lokasi, tombol ubah dan hapus
else tidak ditemukan
  E --> UI : tidak ditemukan
  UI --> P : pesan dan kembali ke daftar
end
deactivate E
deactivate UI
@enduml
```

### UC13 — Melihat Daftar Alamat Tersimpan

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
skinparam sequenceReferenceBackgroundColor white
hide footbox
autonumber
title UC13 - Melihat Daftar Alamat Tersimpan
actor "Pelaku UMKM" as P
participant "__:Halaman Alamat__" as UI
participant "__:AlamatTersimpan__" as A

P -> UI : bukaAlamatTersimpan()
activate UI
UI -> A : ambilDaftar()
activate A
A --> UI : daftar alamat
deactivate A
alt daftar kosong
  UI --> P : ajakan menambah alamat
else ada alamat
  UI --> P : daftar label dan alamat
end
deactivate UI
@enduml
```

### UC14 — Menambah Alamat Tersimpan

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
skinparam sequenceReferenceBackgroundColor white
hide footbox
autonumber
title UC14 - Menambah Alamat Tersimpan
actor "Pelaku UMKM" as P
participant "__:Halaman Alamat__" as UI
participant "__:AlamatTersimpan__" as A

P -> UI : pilihTambahAlamat()
activate UI
ref over P, UI : UC17 Menentukan Lokasi di Peta
UI --> P : formulir terisi alamat dan pratinjau lokasi
deactivate UI
P -> UI : simpan(label, kategori, alamat)
activate UI
UI -> UI : validasi(data)
alt data tidak lengkap
  UI --> P : pesan perbaikan
else data lengkap
  UI -> A : tambah(data)
  activate A
  A --> UI : alamat baru
  deactivate A
  UI --> P : daftar alamat terbaru
end
deactivate UI
@enduml
```

### UC15 — Mengubah Alamat Tersimpan

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
skinparam sequenceReferenceBackgroundColor white
hide footbox
autonumber
title UC15 - Mengubah Alamat Tersimpan
actor "Pelaku UMKM" as P
participant "__:Halaman Alamat__" as UI
participant "__:AlamatTersimpan__" as A

P -> UI : pilihUbah(idAlamat)
activate UI
UI -> A : ambil(idAlamat)
activate A
A --> UI : data alamat
deactivate A
UI --> P : formulir terisi dan pratinjau lokasi
deactivate UI
P -> UI : ubahData(label, kategori, alamat)
activate UI
opt ubah lokasi
  ref over P, UI : UC17 Menentukan Lokasi di Peta
end
P -> UI : simpan()
UI -> UI : validasi(data)
alt data tidak lengkap
  UI --> P : pesan perbaikan
else data lengkap
  UI -> A : ubah(data)
  activate A
  A --> UI : alamat diperbarui
  deactivate A
  UI --> P : daftar alamat terbaru
end
deactivate UI
@enduml
```

### UC16 — Menghapus Alamat Tersimpan

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
skinparam sequenceReferenceBackgroundColor white
hide footbox
autonumber
title UC16 - Menghapus Alamat Tersimpan
actor "Pelaku UMKM" as P
participant "__:Halaman Alamat__" as UI
participant "__:AlamatTersimpan__" as A

P -> UI : pilihHapus(idAlamat)
activate UI
UI --> P : permintaan konfirmasi
deactivate UI
alt mengonfirmasi
  P -> UI : konfirmasi()
  activate UI
  UI -> A : hapus(idAlamat)
  activate A
  A --> UI : terhapus
  deactivate A
  UI --> P : daftar alamat terbaru
  deactivate UI
else membatalkan
  P -> UI : batal()
  activate UI
  UI --> P : daftar alamat tidak berubah
  deactivate UI
end
@enduml
```

### UC17 — Menentukan Lokasi di Peta

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
skinparam sequenceReferenceBackgroundColor white
hide footbox
autonumber
title UC17 - Menentukan Lokasi di Peta
actor "Pelaku UMKM" as P
participant "__:Halaman Peta__" as UI
participant "__:Layanan Peta__" as LP

P -> UI : bukaPeta()
activate UI
UI --> P : peta dan kolom pencarian
loop sampai lokasi sesuai
  alt mencari alamat
    P -> UI : cari(namaTempat)
    UI -> LP : cariAlamat(namaTempat)
    activate LP
    LP --> UI : saran lokasi
    deactivate LP
    UI --> P : daftar saran
    P -> UI : pilihSaran(lokasi)
  else menggeser pin atau memakai lokasi perangkat
    P -> UI : tentukanTitik(koordinat)
  end
  UI -> LP : alamatDariKoordinat(koordinat)
  activate LP
  LP --> UI : alamat perkiraan
  deactivate LP
  UI --> P : pin dan alamat perkiraan
end
alt mengonfirmasi
  P -> UI : konfirmasiLokasi()
  UI --> P : koordinat dan alamat dikembalikan ke proses pemanggil
else membatalkan
  P -> UI : batal()
  UI --> P : kembali tanpa titik
end
deactivate UI
@enduml
```

### UC18 dan UC19 — Mengatur Konsumsi dan Harga BBM

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
skinparam sequenceReferenceBackgroundColor white
hide footbox
autonumber
title UC18, UC19 - Mengatur Konsumsi dan Harga BBM
actor "Pelaku UMKM" as P
participant "__:Halaman Pengaturan__" as UI
participant "__:PengaturanKendaraan__" as K

P -> UI : bukaPengaturanKendaraan()
activate UI
UI -> K : ambil()
activate K
K --> UI : pengaturan tersimpan atau nilai bawaan
deactivate K
UI --> P : formulir dan pilihan cepat
deactivate UI
P -> UI : simpan(konsumsi, harga, jenisBBM)
activate UI
UI -> UI : validasi(data)
alt konsumsi <= 0 atau harga < 0
  UI --> P : pesan perbaikan
else valid
  UI -> K : simpan(data)
  activate K
  K --> UI : tersimpan
  deactivate K
  UI --> P : konfirmasi
end
deactivate UI
@enduml
```

### UC20 dan UC21 — Melihat dan Mengubah Profil

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
skinparam sequenceReferenceBackgroundColor white
hide footbox
autonumber
title UC20, UC21 - Melihat dan Mengubah Profil
actor "Pelaku UMKM" as P
participant "__:Halaman Profil__" as UI
participant "__:Pengguna__" as Pg
participant "__:Layanan Autentikasi__" as Auth

P -> UI : bukaProfil()
activate UI
UI -> Pg : ambilProfil()
activate Pg
Pg --> UI : profil
deactivate Pg
UI --> P : nama, email, dan menu
deactivate UI
opt ubah profil (UC21)
  P -> UI : simpan(nama, kataSandiLama, kataSandiBaru)
  activate UI
  UI -> UI : validasi(data)
  opt mengganti kata sandi
    UI -> Auth : gantiKataSandi(kataSandiLama, kataSandiBaru)
    activate Auth
    Auth --> UI : hasil verifikasi
    deactivate Auth
  end
  UI -> Pg : ubahProfil(nama)
  activate Pg
  Pg --> UI : profil diperbarui
  deactivate Pg
  UI --> P : profil terbaru
  deactivate UI
end
@enduml
```

Bila validasi gagal atau kata sandi saat ini salah, sistem menampilkan pesan perbaikan dan tidak menyimpan perubahan.

### UC22 dan UC23 — Menentukan Titik Awal

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
skinparam sequenceReferenceBackgroundColor white
hide footbox
autonumber
title UC22, UC23 - Menentukan Titik Awal
actor "Pelaku UMKM" as P
participant "__:Halaman Rencana__" as UI
participant "__:DrafRencana__" as Dr
participant "__:AlamatTersimpan__" as A

P -> UI : bukaRencanaKunjungan()
activate UI
UI -> Dr : ambilAktif()
activate Dr
Dr --> UI : draf aktif atau kosong
deactivate Dr
alt ada draf aktif dan pelaku melanjutkan
  UI --> P : langkah terakhir draf
else tidak ada draf atau pelaku memilih buat baru
  UI -> Dr : buat()
  activate Dr
  Dr --> UI : draf baru
  deactivate Dr
  UI --> P : pilihan titik awal
end
alt lokasi perangkat
  P -> UI : gunakanLokasiPerangkat()
  UI -> UI : bacaLokasiPerangkat()
  opt izin ditolak
    UI --> P : pesan untuk memilih cara lain
  end
else alamat tersimpan (UC23)
  P -> UI : pilihDariAlamatTersimpan()
  UI -> A : ambilDaftar()
  activate A
  A --> UI : daftar alamat
  deactivate A
  UI --> P : daftar alamat
  P -> UI : pilih(alamat)
else peta
  ref over P, UI : UC17 Menentukan Lokasi di Peta
end
UI -> Dr : tentukanTitikAwal(titik)
activate Dr
Dr --> UI : titik awal tersimpan
deactivate Dr
UI --> P : titik awal dan alamatnya
P -> UI : lanjut()
UI --> P : halaman pemilihan pelanggan (UC24)
deactivate UI
@enduml
```

Bila ada draf aktif yang belum selesai dan pelaku melanjutkannya, alur berlanjut dari langkah terakhir draf tersebut, sehingga pesan berikutnya hanya berlaku untuk draf baru atau saat pelaku kembali ke langkah titik awal.

### UC24 — Memilih Pelanggan untuk Rencana

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
skinparam sequenceReferenceBackgroundColor white
hide footbox
autonumber
title UC24 - Memilih Pelanggan untuk Rencana
actor "Pelaku UMKM" as P
participant "__:Halaman Rencana__" as UI
participant "__:Pelanggan__" as E
participant "__:DrafRencana__" as Dr

activate UI
UI -> E : ambilDaftar()
activate E
E --> UI : daftar pelanggan
deactivate E
UI --> P : daftar pelanggan dengan kotak centang
loop memilih pelanggan
  P -> UI : centang(pelanggan)
  UI --> P : jumlah pelanggan terpilih
end
opt mencari pelanggan
  ref over P, UI : UC12 Mencari Pelanggan
end
opt menambah pelanggan baru
  ref over P, UI : UC8 Menambah Pelanggan
end
P -> UI : lanjut()
UI -> Dr : pilihPelanggan(daftar)
activate Dr
alt terpilih 1 sampai 50 pelanggan
  Dr --> UI : pilihan tersimpan
  UI --> P : halaman titik akhir (UC25)
else belum ada pelanggan terpilih
  Dr --> UI : ditolak
  UI --> P : pesan pilih minimal satu pelanggan
end
deactivate Dr
deactivate UI
@enduml
```

### UC25 — Menentukan Titik Akhir

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
skinparam sequenceReferenceBackgroundColor white
hide footbox
autonumber
title UC25 - Menentukan Titik Akhir
actor "Pelaku UMKM" as P
participant "__:Halaman Rencana__" as UI
participant "__:DrafRencana__" as Dr

activate UI
UI --> P : pilihan titik akhir
alt sama dengan titik awal
  P -> UI : pilihSamaDenganTitikAwal()
else lokasi lain
  P -> UI : pilihLokasiLain()
  ref over P, UI : lokasi perangkat, alamat tersimpan, atau UC17 Menentukan Lokasi di Peta
end
UI -> Dr : tentukanTitikAkhir(titik)
activate Dr
Dr --> UI : titik akhir tersimpan
deactivate Dr
P -> UI : lanjut()
UI --> P : ringkasan rencana (UC27)
deactivate UI
@enduml
```

### UC26 dan UC27 — Meninjau, Mengubah, dan Mengonfirmasi Rencana

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
skinparam sequenceReferenceBackgroundColor white
hide footbox
autonumber
title UC26, UC27 - Meninjau, Mengubah, dan Mengonfirmasi Rencana
actor "Pelaku UMKM" as P
participant "__:Halaman Rencana__" as UI
participant "__:DrafRencana__" as Dr

activate UI
UI --> P : ringkasan titik awal, pelanggan, dan titik akhir
loop selama pelaku mengubah rencana (UC26)
  P -> UI : ubahBagian(bagian)
  UI -> UI : catatKondisiAwal()
  ref over P, UI : UC22, UC24, atau UC25 dalam mode ubah pada draf yang sama
  alt simpan perubahan
    P -> UI : simpanPerubahan()
    UI -> Dr : periksaKelengkapan()
    activate Dr
    Dr --> UI : valid
    deactivate Dr
  else kembali
    P -> UI : kembali()
    opt ada perubahan
      UI --> P : konfirmasi buang perubahan
      P -> UI : buangPerubahan()
      UI -> Dr : tentukanTitikAwal, pilihPelanggan, atau tentukanTitikAkhir (nilai awal)
      activate Dr
      Dr --> UI : draf dipulihkan
      deactivate Dr
    end
  end
  UI --> P : ringkasan terbaru
end
P -> UI : optimasiRute()
UI -> Dr : periksaKelengkapan()
activate Dr
alt rencana lengkap
  Dr --> UI : lengkap
  ref over P, UI : UC28 Mengoptimalkan Rute
else belum lengkap
  Dr --> UI : bagian yang belum diisi
  UI --> P : pesan bagian yang perlu dilengkapi
end
deactivate Dr
deactivate UI
@enduml
```

### UC28 dan UC29 — Mengoptimalkan Rute

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
skinparam sequenceReferenceBackgroundColor white
hide footbox
autonumber
title UC28, UC29 - Mengoptimalkan Rute
actor "Pelaku UMKM" as P
participant "__:Halaman Rencana__" as UI
participant "__:Layanan Optimasi__" as S
participant "__:Layanan Peta__" as LP
participant "__:Modul ACO__" as ACO
participant "__:RencanaKunjungan__" as R

P -> UI : optimasiRute()
activate UI
UI -> S : optimalkan(titikAwal, pelanggan, titikAkhir, pengaturan)
activate S
S -> LP : ambilMatriksJarak(titik)
activate LP
alt matriks gagal diperoleh atau ada titik tidak terhubung
  LP --> S : gagal
  S --> UI : galat lokasi tidak terhubung
  UI --> P : pesan untuk memeriksa lokasi
else matriks tersedia
  LP --> S : matriks jarak dan durasi
  deactivate LP
  S -> ACO : cariUrutanTerbaik(matriks, titikAwal, titikAkhir)
  activate ACO
  ACO --> S : urutan terbaik
  deactivate ACO
  S -> S : susunLokasiKunjungan(urutan)
  S -> LP : ambilGarisRute(urutanKoordinat)
  activate LP
  alt garis rute gagal diperoleh
    LP --> S : gagal
    S --> UI : galat garis rute
    UI --> P : pesan untuk mencoba lagi
  else garis rute tersedia
    LP --> S : geometri rute
    deactivate LP
    S -> S : hitungEstimasi(jarak, durasi, pengaturan)
    opt mode akun
      S -> R : simpan(hasil)
      activate R
      R --> S : tersimpan
      deactivate R
    end
    S --> UI : hasil rute
    opt mode tamu
      UI -> R : simpan(hasil)
      activate R
      R --> UI : tersimpan di perangkat
      deactivate R
    end
    UI --> P : halaman hasil (UC30)
  end
end
deactivate S
deactivate UI
@enduml
```

Pesan 3 sampai 5 adalah UC29 Memperoleh Data Jarak dan Durasi Jalan. `:Modul ACO` adalah kumpulan fungsi murni yang tidak mengakses jaringan maupun basis data.

### UC30 dan UC31 — Melihat Hasil dan Estimasi

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
skinparam sequenceReferenceBackgroundColor white
hide footbox
autonumber
title UC30, UC31 - Melihat Hasil dan Estimasi
actor "Pelaku UMKM" as P
participant "__:Halaman Hasil__" as UI
participant "__:RencanaKunjungan__" as R
participant "__:PengaturanKendaraan__" as K

activate UI
UI -> R : ambil(idRencana)
activate R
R --> UI : urutan lokasi, geometri, jarak, dan durasi
deactivate R
UI -> K : hitungEstimasi(jarak)
activate K
K --> UI : kebutuhan BBM dan biaya
deactivate K
UI --> P : peta, urutan kunjungan, dan estimasi
opt mengubah pengaturan kendaraan
  P -> UI : ubahKendaraan()
  ref over P, UI : UC18 dan UC19 Mengatur Konsumsi dan Harga BBM
  UI -> K : hitungEstimasi(jarak)
  activate K
  K --> UI : estimasi baru
  deactivate K
  UI --> P : estimasi terbaru
  note right of UI : Riwayat tersimpan tidak berubah.
end
opt membuka navigasi
  ref over P, UI : UC32 Membuka Rute di Navigasi Eksternal
end
deactivate UI
@enduml
```

### UC32 — Membuka Rute di Navigasi Eksternal

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
skinparam sequenceReferenceBackgroundColor white
hide footbox
autonumber
title UC32 - Membuka Rute di Navigasi Eksternal
actor "Pelaku UMKM" as P
participant "__:Panel Navigasi__" as UI
participant "__:RencanaKunjungan__" as R
participant "__:Penyimpanan Perangkat__" as S
participant "__:Google Maps__" as GM

P -> UI : bukaNavigasi()
activate UI
UI -> S : ambilModa(rencana)
activate S
S --> UI : moda tersimpan
deactivate S
UI --> P : urutan lokasi kunjungan
alt satu tujuan (UC32a)
  opt moda belum dipilih atau diganti
    P -> UI : pilihModa(moda)
    UI -> S : simpanModa(rencana, moda)
    activate S
    S --> UI : moda tersimpan
    deactivate S
  end
  P -> UI : navigasiKe(lokasi)
  UI -> R : buatTautanNavigasi(lokasi, moda)
  activate R
  R --> UI : tautan navigasi
  deactivate R
  UI -> GM : buka(tautan)
  activate GM
  GM --> P : navigasi dari lokasi saat ini
  deactivate GM
else salin tautan rute bertahap (UC32b)
  P -> UI : salinTautanRute()
  UI -> R : buatTautanNavigasi(semuaLokasi)
  activate R
  R --> UI : tautan per bagian, maksimal 10 titik
  deactivate R
  UI -> UI : salinKePapanKlip(tautan)
  alt berhasil disalin
    UI --> P : konfirmasi tautan disalin
  else gagal disalin
    UI --> P : tanpa konfirmasi, tombol salin tetap tersedia
  end
end
deactivate UI
@enduml
```

Google Maps dapat memilih jalan yang berbeda dari garis rute hasil optimasi.

### UC33 — Melihat Riwayat

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
skinparam sequenceReferenceBackgroundColor white
hide footbox
autonumber
title UC33 - Melihat Riwayat
actor "Pelaku UMKM" as P
participant "__:Halaman Riwayat__" as UI
participant "__:RencanaKunjungan__" as R

P -> UI : bukaRiwayat()
activate UI
UI -> R : ambilDaftar()
activate R
R --> UI : daftar rencana tersimpan
deactivate R
alt daftar kosong
  UI --> P : ajakan membuat rencana
else ada riwayat
  UI --> P : daftar riwayat per tanggal
  opt mencari riwayat
    P -> UI : cari(kataKunci)
    UI --> P : daftar tersaring
  end
end
deactivate UI
@enduml
```

### UC34 — Melihat Detail Riwayat

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
skinparam sequenceReferenceBackgroundColor white
hide footbox
autonumber
title UC34 - Melihat Detail Riwayat
actor "Pelaku UMKM" as P
participant "__:Halaman Riwayat__" as UI
participant "__:RencanaKunjungan__" as R

P -> UI : pilihRiwayat(idRencana)
activate UI
UI -> R : ambil(idRencana)
activate R
alt ditemukan
  R --> UI : rencana dan lokasi kunjungan
  UI -> R : hitungPerkiraanTiba()
  R --> UI : perkiraan waktu tiba per lokasi
  UI --> P : peta, urutan, estimasi, dan perkiraan tiba
  opt membuka navigasi
    ref over P, UI : UC32 Membuka Rute di Navigasi Eksternal
  end
else tidak ditemukan
  R --> UI : tidak ditemukan
  UI --> P : pesan dan kembali ke daftar
end
deactivate R
deactivate UI
@enduml
```

Perkiraan waktu tiba dihitung dari waktu pembuatan rencana ditambah akumulasi durasi segmen. Nilai ini bukan jadwal tersimpan.

### UC35 — Menghapus Riwayat

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
skinparam sequenceReferenceBackgroundColor white
hide footbox
autonumber
title UC35 - Menghapus Riwayat
actor "Pelaku UMKM" as P
participant "__:Halaman Riwayat__" as UI
participant "__:RencanaKunjungan__" as R

P -> UI : pilihHapus(daftarIdRencana)
activate UI
UI --> P : permintaan konfirmasi
deactivate UI
alt mengonfirmasi
  P -> UI : konfirmasi()
  activate UI
  UI -> R : hapus(daftarIdRencana)
  activate R
  R --> UI : terhapus beserta lokasi kunjungannya
  deactivate R
  UI --> P : daftar riwayat terbaru
  deactivate UI
else membatalkan
  P -> UI : batal()
  activate UI
  UI --> P : daftar riwayat tidak berubah
  deactivate UI
end
@enduml
```
