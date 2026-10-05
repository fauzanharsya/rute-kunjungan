# Activity Diagram

Diagram aktivitas berikut menggambarkan tanggung jawab antara Pelaku UMKM dan Sistem. Keputusan ditampilkan dengan kondisi terjaga dan penggabungan, bukan sebagai urutan panggilan teknis.

---

### UC1 — Menggunakan Aplikasi sebagai Tamu

```plantuml
@startuml
title UC1 - Menggunakan Aplikasi sebagai Tamu
|Pelaku UMKM|
start
:Membuka aplikasi;
|Sistem|
:Menyapa dan menawarkan pilihan masuk, daftar, atau lanjut sebagai tamu;
|Pelaku UMKM|
:Memilih lanjut sebagai tamu;
|Sistem|
:Menjelaskan bahwa data hanya tersimpan di perangkat;
|Pelaku UMKM|
if (Menyetujui?) then (ya)
  |Sistem|
  :Menyiapkan ruang kerja tamu;
  :Mengarahkan ke beranda;
  stop
else (tidak)
  |Sistem|
  :Tetap di halaman awal;
  stop
endif
@enduml
```

### UC2 — Mendaftar Akun

```plantuml
@startuml
title UC2 - Mendaftar Akun
|Pelaku UMKM|
start
:Memilih daftar akun;
|Sistem|
:Menampilkan formulir nama, email, kata sandi;
|Pelaku UMKM|
:Mengisi data;
|Sistem|
if (Data lengkap dan valid?) then (tidak)
  :Menampilkan pesan perbaikan;
  stop
else (ya)
  :Memproses pendaftaran;
  if (Perlu verifikasi email?) then (ya)
    :Meminta pemeriksaan email;
    |Pelaku UMKM|
    :Mengikuti tautan verifikasi;
  else (tidak)
  endif
  |Sistem|
  :Menyiapkan sesi akun;
  if (Ada data tamu?) then (ya)
    :Menawarkan penyalinan data tamu;
    |Pelaku UMKM|
    if (Menyetujui penyalinan?) then (ya)
      |Sistem|
      :Menyalin data tamu ke akun;
    else (tidak)
      |Sistem|
      :Membiarkan data tamu terpisah;
    endif
  else (tidak)
  endif
  |Sistem|
  :Mengarahkan ke beranda;
  stop
endif
@enduml
```

### UC3 — Masuk ke Akun

```plantuml
@startuml
title UC3 - Masuk ke Akun
|Pelaku UMKM|
start
:Memilih masuk;
|Sistem|
:Menampilkan pilihan email/kata sandi atau Google;
|Pelaku UMKM|
if (Metode?) then (email)
  :Memasukkan email dan kata sandi;
else (Google)
  :Memilih masuk dengan Google;
  |Sistem|
  :Mengarahkan ke persetujuan Google;
  |Pelaku UMKM|
  :Menyetujui;
endif
|Sistem|
if (Verifikasi berhasil?) then (tidak)
  :Menampilkan pesan untuk memeriksa kembali;
  stop
else (ya)
  :Menyiapkan sesi masuk;
  if (Ada data tamu?) then (ya)
    :Menawarkan penyalinan data tamu;
    |Pelaku UMKM|
    if (Menyetujui penyalinan?) then (ya)
      |Sistem|
      :Menyalin data tamu ke akun;
    else (tidak)
      |Sistem|
      :Membiarkan data tamu terpisah;
    endif
  else (tidak)
  endif
  |Sistem|
  :Mengarahkan ke beranda;
  stop
endif
@enduml
```

### UC6 — Keluar dari Akun

```plantuml
@startuml
title UC6 - Keluar dari Akun
|Pelaku UMKM|
start
:Memilih keluar;
|Sistem|
:Meminta konfirmasi;
|Pelaku UMKM|
if (Mengonfirmasi?) then (ya)
  |Sistem|
  if (Mode tamu?) then (ya)
    :Membersihkan data lokal tamu;
    :Kembali ke halaman awal;
    stop
  else (akun)
    if (Berhasil mengakhiri sesi?) then (ya)
      :Mengakhiri sesi;
      :Kembali ke halaman awal;
      stop
    else (tidak)
      :Menampilkan pesan kesalahan dan menawarkan coba lagi;
      stop
    endif
  endif
else (tidak)
  |Sistem|
  :Tetap di halaman profil;
  stop
endif
@enduml
```

### UC4 — Memulihkan Kata Sandi

```plantuml
@startuml
title UC4 - Memulihkan Kata Sandi
|Pelaku UMKM|
start
:Memilih lupa kata sandi;
|Sistem|
:Menampilkan formulir email;
|Pelaku UMKM|
:Memasukkan email;
repeat
  |Sistem|
  :Memproses permintaan pemulihan;
  :Menampilkan konfirmasi netral;
  |Pelaku UMKM|
  if (Menerima tautan pemulihan?) then (ya)
    :Mengikuti tautan pemulihan;
    |Sistem|
    if (Tautan valid?) then (ya)
      |Pelaku UMKM|
      :Memasukkan kata sandi baru dan memilih Simpan;
      |Sistem|
      if (Kata sandi baru valid?) then (ya)
        :Menyimpan kata sandi dan mengonfirmasi keberhasilan;
        stop
      else (tidak)
        :Menampilkan pesan perbaikan;
        stop
      endif
    else (tidak)
      :Menjelaskan tautan kedaluwarsa;
    endif
  else (tidak)
  endif
  |Pelaku UMKM|
repeat while (Meminta tautan baru?) is (ya)
|Sistem|
:Mengakhiri pemulihan;
stop
@enduml
```

### UC7 & UC11 & UC12 — Melihat dan Mencari Pelanggan

```plantuml
@startuml
title UC7, UC11, UC12 - Daftar dan Pencarian Pelanggan
|Pelaku UMKM|
start
:Membuka daftar pelanggan;
|Sistem|
if (Ada data pelanggan?) then (tidak)
  :Menampilkan ajakan menambah pelanggan;
  stop
else (ya)
  :Menampilkan daftar dengan pencarian;
  repeat
    |Pelaku UMKM|
    :Memasukkan kata kunci atau memilih pelanggan;
    |Sistem|
    if (Mencari?) then (ya)
      :Menyaring daftar;
      :Menampilkan hasil pencarian;
    else (melihat detail)
      :Menampilkan detail pelanggan;
      stop
    endif
    |Pelaku UMKM|
  repeat while (Melanjutkan pencarian?) is (ya)
  |Sistem|
  :Menampilkan daftar sesuai hasil terakhir;
  stop
endif
@enduml
```

### UC8 & UC9 — Menambah dan Mengubah Pelanggan

```plantuml
@startuml
title UC8, UC9 - Menambah dan Mengubah Pelanggan
|Pelaku UMKM|
start
:Memilih tambah atau ubah pelanggan;
|Sistem|
if (Aksi?) then (menambah)
else (mengubah)
  |Sistem|
  :Menampilkan formulir terisi dengan lokasi yang tetap;
  |Pelaku UMKM|
  :Mengubah informasi teks;
endif
|Pelaku UMKM|
if (Pelanggan baru atau ingin mengubah lokasi?) then (ya)
  |Sistem|
  :Menampilkan peta;
  |Pelaku UMKM|
  :Memilih pin, mencari alamat, atau memakai lokasi saat ini;
  |Sistem|
  :Menampilkan perkiraan alamat;
  |Pelaku UMKM|
  while (Lokasi belum sesuai?) is (ya)
    :Memilih titik lain;
    |Sistem|
    :Memperbarui perkiraan alamat;
    |Pelaku UMKM|
  endwhile (tidak)
  if (Mengonfirmasi lokasi?) then (ya)
    |Sistem|
    :Menampilkan formulir dengan alamat awal atau memperbarui pratinjau lokasi;
  else (tidak)
    :Membatalkan tanpa menyimpan;
    stop
  endif
else (tidak)
endif
|Pelaku UMKM|
:Melengkapi nama, alamat, dan detail lain;
if (Menyimpan?) then (tidak)
  :Membatalkan tanpa menyimpan;
  stop
else (ya)
  |Sistem|
  if (Data wajib dan lokasi lengkap?) then (ya)
    :Menyimpan pelanggan;
    stop
  else (tidak)
    :Menampilkan pesan perbaikan;
    stop
  endif
endif
@enduml
```

### UC10 — Menghapus Pelanggan

```plantuml
@startuml
title UC10 - Menghapus Pelanggan
|Pelaku UMKM|
start
:Memilih hapus pada pelanggan;
|Sistem|
:Meminta konfirmasi;
|Pelaku UMKM|
if (Mengonfirmasi?) then (ya)
  |Sistem|
  if (Mode tamu dan pelanggan terpilih dalam draf aktif?) then (ya)
    :Menolak dengan penjelasan bahwa pelanggan sedang dipakai dalam draf;
    stop
  else (tidak)
    :Menghapus data master pelanggan;
    note right: Snapshot pada riwayat tetap utuh dan tidak diubah otomatis
    stop
  endif
else (tidak)
  :Membatalkan;
  stop
endif
@enduml
```

### UC13–UC16 — Mengelola Alamat Tersimpan

```plantuml
@startuml
title UC13-UC16 - Mengelola Alamat Tersimpan
|Pelaku UMKM|
start
:Membuka daftar alamat tersimpan;
|Sistem|
:Menampilkan daftar alamat;
|Pelaku UMKM|
if (Aksi?) then (menambah)
  :Memilih tambah alamat;
  |Sistem|
  :Menampilkan peta untuk menentukan lokasi;
  |Pelaku UMKM|
  :Menentukan titik dan mengonfirmasi;
  |Sistem|
  :Menampilkan formulir;
  |Pelaku UMKM|
  :Mengisi label dan alamat;
  if (Menyimpan?) then (tidak)
    :Membatalkan;
    stop
  else (ya)
  endif
  |Sistem|
  :Menyimpan alamat;
  :Menampilkan daftar alamat terbaru;
  stop
elseif (mengubah) then (mengubah)
  |Pelaku UMKM|
  :Memilih alamat yang akan diubah;
  |Sistem|
  :Menampilkan formulir terisi;
  |Pelaku UMKM|
  :Memperbarui label, kategori, atau alamat;
  if (Ingin mengubah titik?) then (ya)
    |Sistem|
    :Menampilkan peta;
    |Pelaku UMKM|
    :Menentukan titik dan mengonfirmasi;
    |Sistem|
    :Memperbarui pratinjau lokasi;
  else (tidak)
  endif
  |Pelaku UMKM|
  if (Menyimpan?) then (tidak)
    :Membatalkan;
    stop
  else (ya)
  endif
  |Sistem|
  :Menyimpan perubahan;
  :Menampilkan daftar alamat terbaru;
  stop
elseif (menghapus) then (menghapus)
  |Pelaku UMKM|
  :Memilih hapus pada alamat;
  |Sistem|
  :Meminta konfirmasi;
  |Pelaku UMKM|
  if (Mengonfirmasi?) then (ya)
    |Sistem|
    :Menghapus alamat;
    :Menampilkan daftar alamat terbaru;
    stop
  else (tidak)
    |Sistem|
    :Membatalkan penghapusan;
    stop
  endif
else (melihat)
  |Sistem|
  :Menampilkan daftar alamat;
  stop
endif
@enduml
```

### UC17 — Menentukan Lokasi di Peta

```plantuml
@startuml
title UC17 - Menentukan Lokasi di Peta
|Pelaku UMKM|
start
:Membuka peta;
|Sistem|
:Menampilkan peta dan kotak pencarian;
repeat
  |Pelaku UMKM|
  :Menentukan titik dengan menggeser pin, mencari alamat, atau memakai lokasi saat ini;
  |Sistem|
  :Memperbarui pin dan menampilkan perkiraan alamat;
  |Pelaku UMKM|
repeat while (Belum sesuai?) is (ya)
if (Mengonfirmasi?) then (ya)
  |Sistem|
  :Mengembalikan titik terpilih ke pemanggil;
  stop
else (tidak)
  |Sistem|
  :Menutup tanpa mengirim titik;
  stop
endif
@enduml
```

### UC18 & UC19 — Mengatur Kendaraan dan Bahan Bakar

```plantuml
@startuml
title UC18, UC19 - Mengatur Kendaraan
|Pelaku UMKM|
start
:Membuka pengaturan kendaraan;
    |Sistem|
    :Menampilkan pengaturan konsumsi dan harga saat ini;
|Pelaku UMKM|
if (Ingin mengubah pengaturan?) then (ya)
  |Sistem|
  :Menampilkan pilihan cepat dan kolom pengisian;
  |Pelaku UMKM|
  :Memilih preset atau mengisi manual;
  :Memilih simpan perubahan;
  |Sistem|
  if (Konsumsi lebih dari nol dan harga tidak negatif?) then (tidak)
    :Menampilkan pesan perbaikan;
    stop
  else (ya)
    :Menyimpan pengaturan;
    stop
  endif
else (tidak)
  |Sistem|
  :Selesai melihat pengaturan;
  stop
endif
@enduml
```

### UC20 & UC21 — Profil

```plantuml
@startuml
title UC20, UC21 - Profil
|Pelaku UMKM|
start
:Membuka profil;
|Sistem|
:Menampilkan nama, email, dan menu;
|Pelaku UMKM|
if (Memilih ubah profil?) then (ya)
  |Sistem|
  :Menampilkan formulir nama;
  |Pelaku UMKM|
:Memperbarui nama atau kata sandi;
:Memilih simpan perubahan;
  |Sistem|
  if (Valid?) then (tidak)
    :Menampilkan pesan perbaikan;
    stop
  else (ya)
    :Menyimpan perubahan;
    stop
  endif
else (tidak)
  |Sistem|
  :Selesai melihat profil;
  stop
endif
@enduml
```

### UC22–UC27 — Perencanaan Rute

```plantuml
@startuml
title UC22-UC27 - Perencanaan Rute
|Pelaku UMKM|
start
:Membuka perencanaan rute;
|Sistem|
:Menawarkan pilihan titik awal (lokasi saat ini, alamat tersimpan, peta);
|Pelaku UMKM|
:Menentukan titik awal;
|Sistem|
:Menampilkan daftar pelanggan;
|Pelaku UMKM|
:Memilih pelanggan yang akan dikunjungi (dapat menambah baru, mencari);
|Sistem|
:Menampilkan ringkasan terpilih;
|Pelaku UMKM|
if (Minimal satu terpilih?) then (tidak)
  |Sistem|
  :Menampilkan pesan untuk memilih;
  stop
else (ya)
  :Melanjutkan;
  |Sistem|
  :Menawarkan pilihan titik akhir (kembali ke awal atau lokasi lain);
  |Pelaku UMKM|
  :Menentukan titik akhir;
  |Sistem|
  :Menampilkan ringkasan rencana;
  |Pelaku UMKM|
  repeat
    :Meninjau ringkasan;
    if (Ingin mengubah?) then (ya)
      |Sistem|
      :Menanyakan bagian yang ingin diubah;
      |Pelaku UMKM|
      if (Bagian yang dipilih?) then (titik awal)
        :Memilih mengubah titik awal;
        |Sistem|
        :Menampilkan pilihan titik awal;
        |Pelaku UMKM|
        :Menentukan titik awal baru;
        |Sistem|
        :Memperbarui titik awal pada draf;
        :Menampilkan ringkasan terbaru;
      elseif (pelanggan) then (pelanggan)
        |Pelaku UMKM|
        :Memilih mengubah daftar pelanggan;
        |Sistem|
        :Menampilkan daftar pelanggan;
        |Pelaku UMKM|
        :Memperbarui pilihan pelanggan;
        |Sistem|
        :Memperbarui daftar pada draf;
        :Menampilkan ringkasan terbaru;
      else (titik akhir)
        |Pelaku UMKM|
        :Memilih mengubah titik akhir;
        |Sistem|
        :Menampilkan pilihan titik akhir;
        |Pelaku UMKM|
        :Menentukan titik akhir baru;
        |Sistem|
        :Memperbarui titik akhir pada draf;
        :Menampilkan ringkasan terbaru;
      endif
    else (tidak)
    endif
    |Pelaku UMKM|
  repeat while (Masih ingin mengubah?) is (ya)
  :Meminta optimasi rute;
  |Sistem|
  if (Rencana lengkap?) then (tidak)
    :Menahan aksi optimasi;
    stop
  else (ya)
    :Melanjutkan ke optimasi (UC28);
    stop
  endif
endif
@enduml
```

### UC28 & UC29 — Optimasi Rute

```plantuml
@startuml
title UC28, UC29 - Optimasi Rute
|Pelaku UMKM|
start
:Meminta optimasi rute;
|Sistem|
:Memvalidasi kelengkapan rencana;
if (Tidak lengkap?) then (ya)
  :Menampilkan pesan kekurangan data;
  stop
else (tidak)
  :Memperoleh jarak jalan antar titik;
  if (Ada titik tidak terhubung jalan?) then (ya)
    :Menyampaikan informasi kegagalan secara jelas;
    stop
  else (tidak)
    :Mencari urutan kunjungan terbaik yang ditemukan;
     :Menyusun urutan lokasi kunjungan dan menghitung estimasi;
    :Memperoleh garis rute untuk peta;
    if (Garis rute tidak tersedia?) then (ya)
      :Menyampaikan informasi kegagalan;
      stop
    else (tidak)
    :Menyimpan hasil sebagai rencana akun atau riwayat tamu;
    :Menampilkan hasil (UC30);
      stop
    endif
  endif
endif
@enduml
```

### UC30 & UC31 — Hasil dan Estimasi

```plantuml
@startuml
title UC30, UC31 - Hasil dan Estimasi
|Pelaku UMKM|
start
:Melihat hasil rute optimal;
|Sistem|
:Menampilkan peta dengan garis rute dan penanda bernomor;
:Menampilkan daftar urutan dan estimasi (jarak, durasi, bahan bakar, biaya);
|Pelaku UMKM|
if (Ingin menyesuaikan kendaraan?) then (ya)
  :Membuka pengaturan;
  |Pelaku UMKM|
  :Mengubah pengaturan dan memilih simpan;
  :Kembali ke hasil;
  |Sistem|
  :Memperbarui estimasi pada tampilan hasil;
  note right: Riwayat tersimpan tetap tidak berubah
else (tidak)
endif
if (Ingin navigasi atau menyalin?) then (ya)
  |Pelaku UMKM|
  if (Kebutuhan?) then (satu tujuan)
     :Memilih satu lokasi kunjungan;
    |Sistem|
    :Membuka navigasi dari lokasi saat ini ke tujuan tersebut;
    stop
  else (rute bertahap)
    |Pelaku UMKM|
    :Memilih salin tautan rute;
    |Sistem|
    :Menyiapkan tautan yang mempertahankan semua lokasi kunjungan;
    :Menyalin tautan rute bertahap;
    if (Penyalinan berhasil?) then (ya)
      :Menampilkan konfirmasi tautan telah disalin;
      stop
    else (tidak)
      :Tidak menampilkan konfirmasi keberhasilan penyalinan;
      stop
    endif
  endif
else (tidak)
  stop
endif
@enduml
```

Pada detail riwayat, sistem juga menampilkan perkiraan waktu tiba per lokasi kunjungan sebagai nilai turunan dari waktu pembuatan dan akumulasi durasi segmen. Nilai tersebut bukan jadwal tersimpan atau janji kunjungan. Layanan navigasi eksternal dapat memilih jalan berbeda dari hasil optimasi.

### UC33–UC35 — Riwayat

```plantuml
@startuml
title UC33-UC35 - Riwayat
|Pelaku UMKM|
start
:Membuka riwayat;
|Sistem|
if (Ada riwayat?) then (tidak)
  :Menampilkan ajakan membuat rencana;
  stop
else (ya)
  :Menampilkan daftar riwayat berkelompok per tanggal;
  |Pelaku UMKM|
  if (Aksi yang dipilih?) then (lihat detail)
    :Memilih salah satu riwayat;
    |Sistem|
    :Menampilkan detail rencana tersimpan (urutan, estimasi, peta);
    |Pelaku UMKM|
    if (Menghapus dari detail?) then (ya)
      :Memilih hapus pada riwayat terpilih;
    else (tidak)
      stop
    endif
  elseif (hapus dari daftar) then (hapus)
    |Pelaku UMKM|
    :Memilih hapus pada daftar;
  else (selesai melihat)
    stop
  endif
  |Sistem|
  :Meminta konfirmasi penghapusan;
  |Pelaku UMKM|
  if (Mengonfirmasi?) then (ya)
    |Sistem|
    :Menghapus riwayat yang dipilih;
    stop
  else (tidak)
    :Membatalkan penghapusan;
    stop
  endif
endif
@enduml
```

Pada detail riwayat, bila suatu lokasi kunjungan pada salinan data tidak memiliki identitas pelanggan tertaut, tampilan dapat menandai bahwa informasi pelanggan tidak tersedia; salinan arsip tetap utuh. Perkiraan waktu tiba per lokasi kunjungan merupakan nilai turunan dari waktu pembuatan dan akumulasi durasi segmen, bukan jadwal tersimpan atau janji kunjungan.
