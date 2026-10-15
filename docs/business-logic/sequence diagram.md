# Sequence Diagram

Diagram sekuens berikut menggambarkan interaksi skenario utama dengan partisipan konseptual (batas, kendali, entitas) dan pesan berbahasa domain.

---

### UC1 — Menggunakan Aplikasi sebagai Tamu

```plantuml
@startuml
autonumber
actor "Pelaku UMKM" as Pelaku
participant "Antarmuka" as UI
participant "Controller Sesi" as Kendali
title UC1 - Menggunakan sebagai Tamu
Pelaku -> UI : membuka aplikasi
UI -> Kendali : memeriksa sesi masuk
Kendali --> UI : tidak ada sesi
UI --> Pelaku : menawarkan masuk, daftar, atau tamu
Pelaku -> UI : memilih lanjut sebagai tamu
UI --> Pelaku : menjelaskan data lokal
Pelaku -> UI : menyetujui
UI -> Kendali : menyiapkan ruang kerja tamu
Kendali --> UI : siap
UI --> Pelaku : menampilkan beranda
@enduml
```

### UC2 — Mendaftar Akun

```plantuml
@startuml
autonumber
actor "Pelaku UMKM" as Pelaku
participant "Antarmuka" as UI
participant "Controller Akun" as Kendali
participant "Layanan Verifikasi" as Verifikasi
title UC2 - Mendaftar Akun
Pelaku -> UI : memilih daftar
UI --> Pelaku : menampilkan formulir pendaftaran
Pelaku -> UI : mengisi nama, email, kata sandi
UI -> Kendali : memvalidasi kelengkapan
alt tidak valid
  Kendali --> UI : pesan perbaikan
  UI --> Pelaku : menampilkan pesan
else valid
  UI -> Kendali : memproses pendaftaran
  Kendali -> Verifikasi : mendaftarkan akun
  alt perlu verifikasi email
    Verifikasi --> Pelaku : mengirim tautan verifikasi
    Pelaku -> Verifikasi : mengikuti tautan
  else langsung aktif
  end
  Kendali --> UI : akun siap
  UI -> Kendali : memeriksa apakah ada data tamu yang tersimpan
  alt ada data tamu yang tersimpan
    UI --> Pelaku : menawarkan penyalinan ke akun
    Pelaku -> UI : menyetujui atau menolak
    alt menyetujui
      UI -> Kendali : menyalin data tamu (draf aktif tidak ikut, data tamu tetap tersimpan)
      Kendali --> UI : penyalinan selesai
    end
  end
  UI --> Pelaku : menampilkan beranda masuk
end
@enduml
```

### UC3 — Masuk ke Akun

```plantuml
@startuml
autonumber
actor "Pelaku UMKM" as Pelaku
participant "Antarmuka" as UI
participant "Controller Akun" as Kendali
title UC3 - Masuk ke Akun
Pelaku -> UI : memilih masuk
UI --> Pelaku : menampilkan pilihan masuk
alt email dan kata sandi
  Pelaku -> UI : memasukkan kredensial
  UI -> Kendali : memverifikasi
  alt gagal
    Kendali --> UI : informasi untuk memeriksa kembali
    UI --> Pelaku : menampilkan pesan
  else berhasil
    Kendali --> UI : sesi siap
  end
else Google
  Pelaku -> UI : memilih masuk dengan Google
  UI -> Kendali : meminta otorisasi
  Kendali --> Pelaku : menampilkan persetujuan Google
  Pelaku -> Kendali : menyetujui
  Kendali --> UI : sesi siap
end
opt autentikasi berhasil
  opt ada data tamu yang tersimpan
    UI --> Pelaku : menawarkan penyalinan data tamu
    Pelaku -> UI : menyetujui atau menolak
    alt menyetujui
      UI -> Kendali : menyalin data tamu (hanya jika ada, draf tidak ikut)
      Kendali --> UI : penyalinan selesai
      UI --> Pelaku : menampilkan konfirmasi
    end
  end
  UI --> Pelaku : menampilkan beranda
end
@enduml
```

### UC6 — Keluar dari Akun

```plantuml
@startuml
autonumber
actor "Pelaku UMKM" as Pelaku
participant "Antarmuka" as UI
participant "Controller Sesi" as Kendali
title UC6 - Keluar
Pelaku -> UI : memilih keluar
UI --> Pelaku : meminta konfirmasi
Pelaku -> UI : mengonfirmasi
alt mode tamu
  UI -> Kendali : membersihkan data lokal tamu
  Kendali --> UI : selesai
  UI --> Pelaku : kembali ke halaman awal
else mode akun
  UI -> Kendali : mengakhiri sesi lokal
  alt berhasil
    Kendali --> UI : sesi diakhiri
    UI --> Pelaku : kembali ke halaman awal
  else gagal
    Kendali --> UI : informasi kesalahan
    UI --> Pelaku : menampilkan pesan dan menawarkan coba lagi
  end
end
@enduml
```

### UC4 — Memulihkan Kata Sandi

```plantuml
@startuml
autonumber
actor "Pelaku UMKM" as Pelaku
participant "Antarmuka" as UI
participant "Controller Akun" as Kendali
title UC4 - Memulihkan Kata Sandi
Pelaku -> UI : memilih lupa kata sandi
UI --> Pelaku : menampilkan formulir email
Pelaku -> UI : memasukkan email
UI -> Kendali : memproses permintaan
Kendali --> UI : menampilkan konfirmasi netral tanpa mengungkapkan status email
UI --> Pelaku : menampilkan konfirmasi
alt pelaku menerima dan mengikuti tautan pemulihan
  Pelaku -> UI : mengikuti tautan pemulihan
  UI -> Kendali : memeriksa tautan pemulihan
  alt tautan valid
    UI --> Pelaku : menampilkan formulir kata sandi baru
    Pelaku -> UI : mengisi kata sandi baru dan memilih simpan
    UI -> Kendali : menetapkan kata sandi baru
    Kendali --> UI : keberhasilan
    UI --> Pelaku : menampilkan keberhasilan
  else tautan tidak valid atau kedaluwarsa
    Kendali --> UI : informasi kedaluwarsa
    UI --> Pelaku : menampilkan pesan dan menawarkan pengulangan
  end
end
@enduml
```

### UC7 — Melihat Daftar Pelanggan dan UC12 — Mencari

```plantuml
@startuml
autonumber
actor "Pelaku UMKM" as Pelaku
participant "Antarmuka" as UI
participant "Controller Pelanggan" as Kendali
title UC7 & UC12 - Daftar dan Pencarian
Pelaku -> UI : membuka daftar pelanggan
UI -> Kendali : meminta daftar
Kendali --> UI : daftar pelanggan
alt kosong
  UI --> Pelaku : menampilkan ajakan menambah
else ada data
  UI --> Pelaku : menampilkan daftar dan pencarian
  Pelaku -> UI : memasukkan kata kunci
  UI -> Kendali : menyaring daftar
  Kendali --> UI : hasil saring
  UI --> Pelaku : menampilkan hasil
end
@enduml
```

### UC8 — Menambah Pelanggan

```plantuml
@startuml
autonumber
actor "Pelaku UMKM" as Pelaku
participant "Antarmuka" as UI
participant "Pemilih Lokasi" as Pemilih
participant "Layanan Geocoding" as Geocoding
participant "Controller Pelanggan" as Kendali
title UC8 - Menambah Pelanggan
Pelaku -> UI : memilih tambah pelanggan
UI --> Pelaku : menampilkan pemilih lokasi
Pelaku -> Pemilih : menentukan titik
Pemilih -> Geocoding : meminta alamat berdasarkan titik
Geocoding --> Pemilih : alamat perkiraan
Pemilih --> UI : mengembalikan titik dan alamat terpilih
UI --> Pelaku : menampilkan formulir terisi awal
Pelaku -> UI : melengkapi data dan menyimpan
UI -> Kendali : memvalidasi
alt tidak lengkap
  Kendali --> UI : pesan perbaikan
  UI --> Pelaku : menampilkan pesan
else lengkap
  UI -> Kendali : menyimpan pelanggan
  Kendali --> UI : berhasil
  UI --> Pelaku : menampilkan daftar terbaru
end
@enduml
```

### UC9 — Mengubah Data Pelanggan

```plantuml
@startuml
autonumber
actor "Pelaku UMKM" as Pelaku
participant "Antarmuka" as UI
participant "Controller Pelanggan" as Kendali
participant "Pemilih Lokasi" as Pemilih
participant "Layanan Geocoding" as Geocoding
title UC9 - Mengubah Pelanggan
Pelaku -> UI : memilih ubah pada pelanggan
UI -> Kendali : meminta data pelanggan
Kendali --> UI : data terisi
UI --> Pelaku : menampilkan formulir
Pelaku -> UI : mengubah informasi teks
opt bila ingin mengubah lokasi
  UI --> Pelaku : menampilkan pemilih lokasi
  Pelaku -> Pemilih : menentukan titik
  Pemilih -> Geocoding : meminta perkiraan alamat
  Geocoding --> Pemilih : alamat perkiraan
  Pemilih --> UI : mengembalikan titik terpilih ke formulir
end
Pelaku -> UI : memilih simpan
UI -> Kendali : memvalidasi dan menyimpan
Kendali --> UI : berhasil
UI --> Pelaku : menampilkan detail terbaru
@enduml
```

### UC10 — Menghapus Pelanggan

```plantuml
@startuml
autonumber
actor "Pelaku UMKM" as Pelaku
participant "Antarmuka" as UI
participant "Controller Pelanggan" as Kendali
title UC10 - Menghapus Pelanggan
Pelaku -> UI : memilih hapus
UI --> Pelaku : meminta konfirmasi
Pelaku -> UI : mengonfirmasi
opt mode tamu
  UI -> Kendali : memeriksa apakah pelanggan terpilih dalam draf aktif
end
alt mode tamu dan terpilih dalam draf aktif
  Kendali --> UI : penolakan dengan penjelasan
  UI --> Pelaku : menampilkan informasi
else mode akun atau tamu yang tidak terpilih dalam draf aktif
  UI -> Kendali : menghapus pelanggan
  Kendali --> UI : berhasil
  UI --> Pelaku : menampilkan daftar terbaru
end
@enduml
```

### UC11 — Melihat Detail Pelanggan

```plantuml
@startuml
autonumber
actor "Pelaku UMKM" as Pelaku
participant "Antarmuka" as UI
participant "Controller Pelanggan" as Kendali
title UC11 - Detail Pelanggan
Pelaku -> UI : memilih pelanggan dari daftar
UI -> Kendali : meminta detail
Kendali --> UI : detail pelanggan
UI --> Pelaku : menampilkan detail dan pratinjau peta
@enduml
```

### UC13–UC16 — Mengelola Alamat Tersimpan

```plantuml
@startuml
autonumber
actor "Pelaku UMKM" as Pelaku
participant "Antarmuka" as UI
participant "Pemilih Lokasi" as Pemilih
participant "Layanan Geocoding" as Geocoding
participant "Controller Alamat" as Kendali
title UC13-UC16 - Alamat Tersimpan
Pelaku -> UI : membuka daftar alamat
UI -> Kendali : meminta daftar
Kendali --> UI : daftar alamat
UI --> Pelaku : menampilkan daftar
alt menambah
  Pelaku -> UI : memilih tambah
  UI --> Pelaku : menampilkan pemilih lokasi
  Pelaku -> Pemilih : menentukan titik
  Pemilih -> Geocoding : meminta alamat berdasarkan titik
  Geocoding --> Pemilih : alamat perkiraan
  Pemilih --> UI : mengembalikan titik dan alamat terpilih
  UI --> Pelaku : menampilkan formulir
  Pelaku -> UI : menyimpan
  UI -> Kendali : menyimpan alamat
  Kendali --> UI : berhasil
else mengubah
  Pelaku -> UI : memilih ubah
  UI --> Pelaku : menampilkan formulir terisi
  Pelaku -> UI : mengubah label, kategori, atau alamat
  opt bila ingin mengubah titik
    UI --> Pelaku : menampilkan pemilih lokasi
    Pelaku -> Pemilih : menentukan titik
    Pemilih -> Geocoding : meminta perkiraan alamat
    Geocoding --> Pemilih : alamat perkiraan
    Pemilih --> UI : mengembalikan titik terpilih ke formulir
  end
  Pelaku -> UI : memilih simpan perubahan
  UI -> Kendali : menyimpan
  Kendali --> UI : berhasil
else menghapus
  Pelaku -> UI : memilih hapus
  UI --> Pelaku : meminta konfirmasi
  Pelaku -> UI : mengonfirmasi
  UI -> Kendali : menghapus alamat
  Kendali --> UI : berhasil
end
UI --> Pelaku : menampilkan daftar terbaru
@enduml
```

### UC17 — Menentukan Lokasi di Peta

```plantuml
@startuml
autonumber
actor "Pelaku UMKM" as Pelaku
participant "Antarmuka" as UI
participant "Pemilih Lokasi" as Pemilih
participant "Layanan Geocoding" as Geocoding
title UC17 - Menentukan Lokasi di Peta
Pelaku -> UI : membuka peta
UI --> Pelaku : menampilkan pemilih lokasi dan pencarian
loop menentukan titik
  Pelaku -> Pemilih : menggeser pin, mencari alamat, atau memakai lokasi saat ini
  Pemilih -> Geocoding : meminta alamat untuk titik terpilih
  Geocoding --> Pemilih : alamat perkiraan
  Pemilih --> UI : mengirim alamat terpilih
  UI --> Pelaku : menampilkan alamat terpilih
end
Pelaku -> UI : mengonfirmasi lokasi
UI -> Pemilih : mengonfirmasi titik terpilih
Pemilih --> UI : mengembalikan titik
UI --> Pelaku : menampilkan lokasi yang dipilih
@enduml
```

### UC18 & UC19 — Mengatur Kendaraan

```plantuml
@startuml
autonumber
actor "Pelaku UMKM" as Pelaku
participant "Antarmuka" as UI
participant "Controller Pengaturan" as Kendali
title UC18 & UC19 - Pengaturan Kendaraan
Pelaku -> UI : membuka pengaturan kendaraan
UI -> Kendali : meminta pengaturan saat ini
Kendali --> UI : pengaturan
UI --> Pelaku : menampilkan formulir dan pilihan cepat
  Pelaku -> UI : mengisi nilai dan memilih Simpan Perubahan
UI -> Kendali : memvalidasi
alt tidak valid
  Kendali --> UI : pesan perbaikan
  UI --> Pelaku : menampilkan pesan
else valid
  UI -> Kendali : menyimpan pengaturan
  Kendali --> UI : berhasil
  UI --> Pelaku : menampilkan konfirmasi
end
@enduml
```

### UC20 & UC21 — Profil

```plantuml
@startuml
autonumber
actor "Pelaku UMKM" as Pelaku
participant "Antarmuka" as UI
participant "Controller Profil" as Kendali
title UC20 & UC21 - Profil
Pelaku -> UI : membuka profil
UI -> Kendali : meminta profil
Kendali --> UI : profil
UI --> Pelaku : menampilkan profil dan menu
alt mengubah profil
  Pelaku -> UI : memilih ubah profil
  UI --> Pelaku : menampilkan formulir
  Pelaku -> UI : mengubah data dan memilih Simpan Perubahan
UI -> Kendali : memvalidasi dan menyimpan
  Kendali --> UI : berhasil
  UI --> Pelaku : menampilkan profil terbaru
end
@enduml
```

### UC22–UC27 — Perencanaan Rute

```plantuml
@startuml
autonumber
actor "Pelaku UMKM" as Pelaku
participant "Antarmuka" as UI
participant "Controller Rencana" as Kendali
title UC22-UC27 - Perencanaan Rute
Pelaku -> UI : membuka perencanaan rute
UI --> Pelaku : menawarkan pilihan titik awal
Pelaku -> UI : menentukan titik awal
UI -> Kendali : menyimpan titik awal
Kendali --> UI : siap
UI --> Pelaku : menampilkan daftar pelanggan
Pelaku -> UI : memilih pelanggan yang akan dikunjungi
UI -> Kendali : menyimpan pilihan
Kendali --> UI : siap
UI --> Pelaku : menawarkan pilihan titik akhir
Pelaku -> UI : menentukan titik akhir
UI -> Kendali : menyimpan titik akhir
Kendali --> UI : siap
loop selama rencana belum dikonfirmasi
  UI --> Pelaku : menampilkan ringkasan rencana
  Pelaku -> UI : meninjau rencana
  alt ingin mengubah
     Pelaku -> UI : memilih UC26 untuk mengubah titik awal, pelanggan, atau titik akhir
    UI --> Pelaku : menampilkan pilihan terkait
     Pelaku -> UI : memilih nilai baru
     UI -> Kendali : memvalidasi pilihan dan memperbarui bagian terpilih pada draf aktif yang sama
     Kendali --> UI : ringkasan rencana terbaru
  else siap
    Pelaku -> UI : mengonfirmasi rencana dan meminta optimasi
    UI -> Kendali : memvalidasi kelengkapan
    alt lengkap
      Kendali --> UI : rencana dikonfirmasi dan siap dioptimalkan
      UI --> Pelaku : melanjutkan ke optimasi
    else belum lengkap
      Kendali --> UI : bagian yang perlu dilengkapi
      UI --> Pelaku : menampilkan kekurangan rencana
    end
  end
end
@enduml
```

### UC28 & UC29 — Optimasi Rute

```plantuml
@startuml
autonumber
actor "Pelaku UMKM" as Pelaku
participant "Antarmuka" as UI
participant "Controller Optimasi" as Kendali
participant "Layanan Jarak Jalan" as Jarak
participant "Layanan Optimasi Rute" as Optimasi
title UC28 & UC29 - Optimasi Rute
Pelaku -> UI : meminta optimasi rute
UI -> Kendali : meneruskan rencana
Kendali -> Jarak : meminta jarak jalan antar titik
alt ada titik tidak terhubung
  Jarak --> Kendali : informasi tidak terhubung
  Kendali --> UI : pesan informatif
  UI --> Pelaku : menampilkan kegagalan tanpa rute
else terhubung
  Jarak --> Kendali : matriks jarak dan durasi
  Kendali -> Optimasi : mencari urutan rute terbaik
  Optimasi --> Kendali : urutan rute terbaik
  Kendali -> Jarak : meminta garis rute untuk urutan terpilih
  alt garis rute tidak tersedia
    Jarak --> Kendali : kegagalan
    Kendali --> UI : pesan informatif
    UI --> Pelaku : menampilkan kegagalan
  else tersedia
    Jarak --> Kendali : garis rute
    Kendali -> Kendali : menghitung estimasi (jarak, durasi, bahan bakar, biaya)
    Kendali -> Kendali : menyimpan hasil (akun: sebagai rencana tersimpan; tamu: sebagai riwayat lokal)
    Kendali --> UI : hasil rute dan estimasi
    UI --> Pelaku : menampilkan hasil
  end
end
@enduml
```

### UC30 & UC31 — Hasil dan Estimasi

```plantuml
@startuml
autonumber
actor "Pelaku UMKM" as Pelaku
participant "Antarmuka" as UI
participant "Controller Hasil" as Kendali
title UC30 & UC31 - Hasil
Pelaku -> UI : melihat hasil rute
UI -> Kendali : meminta hasil
Kendali --> UI : rute, urutan, dan estimasi
UI --> Pelaku : menampilkan peta, daftar urutan, dan estimasi
alt ingin menyesuaikan kendaraan
  Pelaku -> UI : membuka pengaturan
  UI --> Pelaku : menampilkan pengaturan kendaraan
  Pelaku -> UI : mengubah dan menyimpan pengaturan
  UI -> Kendali : memvalidasi dan menyimpan pengaturan
  Kendali --> UI : pengaturan tersimpan
  Kendali -> Kendali : memperbarui estimasi hasil yang sedang dilihat
  UI --> Pelaku : menampilkan estimasi terbaru
end
@enduml
```

### UC32 — Menavigasi dan Menyalin Rute

```plantuml
@startuml
autonumber
actor "Pelaku UMKM" as Pelaku
participant "Antarmuka" as UI
participant "Controller Navigasi" as Kendali
participant "Layanan Navigasi" as Nav
title UC32 - Navigasi dan Salinan Rute
Pelaku -> UI : memilih aksi navigasi/salin pada hasil atau riwayat
alt navigasi satu tujuan
  Pelaku -> UI : memilih satu lokasi kunjungan
  UI -> Nav : membuka navigasi dari lokasi saat ini ke tujuan
  Nav --> Pelaku : menampilkan navigasi
else salin rute bertahap
  Pelaku -> UI : memilih salin tautan rute
  UI -> Kendali : menyiapkan tautan yang mempertahankan semua lokasi kunjungan
  Kendali --> UI : tautan rute bertahap untuk pratinjau
  UI -> Kendali : menyalin tautan
  alt berhasil disalin
    Kendali --> UI : tautan telah disalin
    UI --> Pelaku : menampilkan konfirmasi penyalinan
  else penyalinan gagal
    note over UI, Pelaku : Tidak ada konfirmasi penyalinan.
  end
end
@enduml
```

### UC33–UC35 — Riwayat

```plantuml
@startuml
autonumber
actor "Pelaku UMKM" as Pelaku
participant "Antarmuka" as UI
participant "Controller Riwayat" as Kendali
title UC33-UC35 - Riwayat
Pelaku -> UI : membuka riwayat
UI -> Kendali : meminta daftar riwayat
Kendali --> UI : daftar riwayat
alt kosong
  UI --> Pelaku : menampilkan ajakan membuat rencana
else ada data
  UI --> Pelaku : menampilkan daftar berkelompok per tanggal
  Pelaku -> UI : memilih salah satu riwayat
  UI -> Kendali : meminta detail
  Kendali --> UI : salinan rencana tersimpan, termasuk urutan, estimasi, dan peta
  UI -> UI : menurunkan perkiraan waktu tiba dari waktu pembuatan dan durasi segmen
  UI --> Pelaku : menampilkan detail
  note right of UI : Penanda informasi pelanggan tidak tersedia hanya bila salinan data tidak memiliki identitas pelanggan tertaut. Arsip tidak diubah.
  alt ingin menghapus
    Pelaku -> UI : memilih hapus
    UI --> Pelaku : meminta konfirmasi
    Pelaku -> UI : mengonfirmasi
    UI -> Kendali : menghapus riwayat
    Kendali --> UI : berhasil
    UI --> Pelaku : menampilkan daftar terbaru
  end
end
@enduml
```

### UC5 — Menyalin Data Tamu ke Akun

```plantuml
@startuml
autonumber
actor "Pelaku UMKM" as Pelaku
participant "Antarmuka" as UI
participant "Controller Akun" as Kendali
title UC5 - Menyalin Data Tamu
UI --> Pelaku : menawarkan penyalinan data tamu
alt menolak
  Pelaku -> UI : menolak
  UI --> Pelaku : tetap terpisah, tidak ada penyalinan
else menyetujui
  Pelaku -> UI : menyetujui
  UI -> Kendali : menyalin data tamu
  alt tidak ada data tamu yang tersimpan
    Kendali --> UI : tidak ada yang disalin
  else penyalinan sama sudah pernah dilakukan
    Kendali --> UI : tidak diulang
  else ada perubahan pada penyalinan yang sama
    Kendali --> UI : ditolak karena berbeda
  else gagal
    Kendali --> UI : tidak ada penyalinan parsial, menampilkan pesan
  else berhasil
    Kendali -> Kendali : menyalin pelanggan, alamat, riwayat dengan identitas baru
    Kendali -> Kendali : menyalin pengaturan hanya jika akun belum memiliki
    note right: Draf aktif tidak ikut disalin. Data tamu tetap tersimpan.
    Kendali --> UI : penyalinan selesai
    UI --> Pelaku : menampilkan konfirmasi
  end
end
@enduml
```
