# Activity Diagram

Activity diagram menggambarkan alur kerja setiap use case dengan *swimlane* untuk memisahkan tanggung jawab `Pelaku UMKM`, `Sistem`, dan bila diperlukan `Layanan Peta`. Notasi mengikuti Dennis, Wixom, dan Tegarden: setiap keputusan memiliki *guard condition* dalam kurung siku, cabang yang berpisah digabung kembali dengan *merge node*, dan setiap diagram berakhir pada satu *final node*. Use case lain yang dipanggil ditulis dengan kode use case-nya, misalnya `(UC17)`, dan dirinci pada diagramnya sendiri.

---

### UC1 — Menggunakan Aplikasi sebagai Tamu

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
title UC1 - Menggunakan Aplikasi sebagai Tamu
|Pelaku UMKM|
|Sistem|
|Pelaku UMKM|
start
:Membuka aplikasi;
|Sistem|
:Menampilkan pilihan masuk, daftar,
atau lanjut sebagai tamu;
|Pelaku UMKM|
:Memilih lanjut sebagai tamu;
|Sistem|
:Menjelaskan bahwa data tamu
hanya tersimpan di perangkat;
|Pelaku UMKM|
if (Menyetujui?) then ([ya])
  |Sistem|
  :Menyiapkan ruang kerja tamu;
  :Menampilkan Beranda;
else ([tidak])
  |Sistem|
  :Tetap menampilkan halaman awal;
endif
|Pelaku UMKM|
stop
@enduml
```

### UC2 — Mendaftar Akun

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
title UC2 - Mendaftar Akun
|Pelaku UMKM|
|Sistem|
|Pelaku UMKM|
start
:Memilih Daftar;
|Sistem|
:Menampilkan formulir pendaftaran;
repeat
  |Pelaku UMKM|
  :Mengisi nama, email, dan kata sandi;
  |Sistem|
  :Memvalidasi data dan mendaftarkan akun;
repeat while (Pendaftaran berhasil?) is ([tidak])
->[ya];
if (Perlu verifikasi email?) then ([ya])
  |Pelaku UMKM|
  :Membuka tautan verifikasi dari email;
else ([tidak])
endif
|Sistem|
:Menyiapkan sesi dan profil;
if (Ada data tamu di perangkat?) then ([ya])
  :Menawarkan penyalinan data tamu (UC5);
else ([tidak])
endif
:Menampilkan Beranda;
stop
@enduml
```

### UC3 — Masuk ke Akun

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
title UC3 - Masuk ke Akun
|Pelaku UMKM|
|Sistem|
|Pelaku UMKM|
start
:Memilih Masuk;
|Sistem|
:Menampilkan formulir masuk
dan pilihan Google;
|Pelaku UMKM|
if (Metode masuk?) then ([email])
  :Mengisi email dan kata sandi;
else ([Google])
  :Menyetujui otorisasi
  di halaman Google;
endif
|Sistem|
:Memverifikasi identitas;
if (Berhasil?) then ([ya])
  :Menyiapkan sesi dan profil;
  if (Ada data tamu di perangkat?) then ([ya])
    :Menawarkan penyalinan data tamu (UC5);
  else ([tidak])
  endif
  :Menampilkan Beranda;
else ([tidak])
  :Menampilkan pesan kegagalan;
endif
stop
@enduml
```

### UC4 — Memulihkan Kata Sandi

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
title UC4 - Memulihkan Kata Sandi
|Pelaku UMKM|
|Sistem|
|Pelaku UMKM|
start
:Memilih Lupa kata sandi;
|Sistem|
:Menampilkan formulir email;
|Pelaku UMKM|
:Memasukkan email;
|Sistem|
:Mengirim permintaan pemulihan;
:Menampilkan konfirmasi netral;
|Pelaku UMKM|
:Membuka tautan pemulihan dari email;
|Sistem|
if (Tautan valid?) then ([ya])
  :Menampilkan formulir kata sandi baru;
  repeat
    |Pelaku UMKM|
    :Mengisi kata sandi baru
    dan konfirmasinya;
    |Sistem|
    :Memvalidasi kata sandi;
  repeat while (Valid?) is ([tidak])
  ->[ya];
  :Menyimpan kata sandi baru;
  :Menampilkan konfirmasi berhasil;
else ([tidak])
  :Menampilkan pesan tautan
  kedaluwarsa;
endif
stop
@enduml
```

### UC5 — Menyalin Data Tamu ke Akun

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
title UC5 - Menyalin Data Tamu ke Akun
|Pelaku UMKM|
|Sistem|
start
if (Dipicu dari?) then ([setelah UC2/UC3])
  :Memeriksa data tamu yang belum disalin ke akun ini
  dan belum ditolak atau berubah sejak ditolak;
  note right
    Bila data tamu sudah disalin ke akun ini,
    penyalinan tidak ditawarkan lagi dan halaman
    Akun menampilkan tanggal penyalinan.
  end note
else ([menu Impor Data Tamu])
  |Pelaku UMKM|
  :Memilih Impor Data Tamu
  di halaman Akun;
endif
|Sistem|
:Menawarkan penyalinan data tamu;
|Pelaku UMKM|
if (Menyetujui?) then ([ya])
  |Sistem|
  :Memeriksa catatan impor tamu;
  switch (Status penyalinan?)
  case ([belum pernah])
    :Menyalin pelanggan, alamat
    tersimpan, dan riwayat;
    :Menyalin pengaturan kendaraan
    bila akun belum memilikinya;
    :Mencatat penyalinan;
    :Menampilkan konfirmasi berhasil;
  case ([sudah, data sama])
    :Tidak mengulang penyalinan;
  endswitch
else ([tidak])
  |Sistem|
  :Mencatat penolakan dan
  membiarkan data tamu terpisah;
endif
|Pelaku UMKM|
stop
@enduml
```

### UC6 — Keluar dari Akun

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
title UC6 - Keluar dari Akun
|Pelaku UMKM|
|Sistem|
|Pelaku UMKM|
start
:Memilih Keluar;
|Sistem|
:Meminta konfirmasi;
|Pelaku UMKM|
if (Mengonfirmasi?) then ([ya])
  |Sistem|
  if (Mode pengguna?) then ([tamu])
    :Menghapus data tamu dari perangkat;
    :Menampilkan halaman awal;
  else ([akun])
    :Mengakhiri sesi akun;
    if (Sesi di perangkat berakhir?) then ([ya])
      :Menampilkan halaman awal;
    else ([tidak])
      :Menampilkan pesan dan
      tombol coba lagi;
    endif
  endif
else ([tidak])
  |Sistem|
  :Tetap menampilkan Profil;
endif
|Pelaku UMKM|
stop
@enduml
```

### UC7, UC11, dan UC12 — Melihat, Mencari, dan Melihat Detail Pelanggan

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
title UC7, UC11, UC12 - Melihat, Mencari, dan Melihat Detail Pelanggan
|Pelaku UMKM|
|Sistem|
|Pelaku UMKM|
start
:Membuka menu Pelanggan;
|Sistem|
:Memuat data pelanggan;
if (Ada pelanggan?) then ([ya])
  :Menampilkan daftar pelanggan
  dan kolom pencarian;
  |Pelaku UMKM|
  while (Ingin mencari?) is ([ya])
    :Mengetik kata kunci (UC12);
    |Sistem|
    :Menyaring daftar berdasarkan
    nama atau alamat;
    |Pelaku UMKM|
  endwhile ([tidak])
  if (Memilih pelanggan?) then ([ya])
    :Memilih salah satu pelanggan;
    |Sistem|
    :Menampilkan detail dan
    pratinjau lokasi (UC11);
  else ([tidak])
  endif
else ([tidak])
  |Sistem|
  :Menampilkan ajakan
  menambah pelanggan;
endif
stop
@enduml
```

### UC8 — Menambah Pelanggan

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
title UC8 - Menambah Pelanggan
|Pelaku UMKM|
|Sistem|
|Pelaku UMKM|
start
:Memilih tambah pelanggan;
:Menentukan lokasi di peta (UC17);
if (Lokasi dikonfirmasi?) then ([ya])
  |Sistem|
  :Menampilkan formulir dengan alamat
  dan pratinjau lokasi terisi;
  repeat
    |Pelaku UMKM|
    :Mengisi nama, alamat,
    telepon, dan catatan;
    :Memilih Simpan;
    |Sistem|
    :Memvalidasi data wajib;
  repeat while (Data lengkap?) is ([tidak])
  ->[ya];
  :Menyimpan pelanggan;
  :Menampilkan daftar pelanggan terbaru;
else ([batal])
  |Sistem|
  :Kembali tanpa menyimpan;
endif
|Pelaku UMKM|
stop
@enduml
```

### UC9 — Mengubah Data Pelanggan

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
title UC9 - Mengubah Data Pelanggan
|Pelaku UMKM|
|Sistem|
|Pelaku UMKM|
start
:Memilih ubah pada detail pelanggan;
|Sistem|
:Menampilkan formulir terisi
dan pratinjau lokasi;
repeat
  |Pelaku UMKM|
  :Mengubah nama, alamat,
  telepon, atau catatan;
  if (Ingin mengubah lokasi?) then ([ya])
    :Menentukan lokasi baru di peta (UC17);
    |Sistem|
    :Memperbarui alamat dan
    pratinjau lokasi;
  else ([tidak])
  endif
  |Pelaku UMKM|
  :Memilih Simpan;
  |Sistem|
  :Memvalidasi data wajib;
repeat while (Data lengkap?) is ([tidak])
->[ya];
:Menyimpan perubahan;
:Menampilkan detail pelanggan terbaru;
stop
@enduml
```

### UC10 — Menghapus Pelanggan

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
title UC10 - Menghapus Pelanggan
|Pelaku UMKM|
|Sistem|
|Pelaku UMKM|
start
:Memilih hapus pada detail pelanggan;
|Sistem|
:Meminta konfirmasi;
|Pelaku UMKM|
if (Mengonfirmasi?) then ([ya])
  |Sistem|
  if (Mode tamu dan pelanggan
  ada di draf aktif?) then ([ya])
    :Menolak dan menjelaskan alasannya;
  else ([tidak])
    :Menghapus data pelanggan;
    :Menampilkan daftar pelanggan terbaru;
  endif
else ([tidak])
  |Sistem|
  :Membatalkan penghapusan;
endif
|Pelaku UMKM|
stop
@enduml
```

Salinan data pelanggan pada riwayat tidak ikut terhapus.

### UC13 — Melihat Daftar Alamat Tersimpan

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
title UC13 - Melihat Daftar Alamat Tersimpan
|Pelaku UMKM|
|Sistem|
|Pelaku UMKM|
start
:Membuka menu Alamat Tersimpan;
|Sistem|
:Memuat alamat tersimpan;
if (Ada alamat?) then ([ya])
  :Menampilkan daftar label
  dan alamat;
else ([tidak])
  :Menampilkan ajakan
  menambah alamat;
endif
stop
@enduml
```

### UC14 — Menambah Alamat Tersimpan

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
title UC14 - Menambah Alamat Tersimpan
|Pelaku UMKM|
|Sistem|
|Pelaku UMKM|
start
:Memilih tambah alamat;
:Menentukan lokasi di peta (UC17);
if (Lokasi dikonfirmasi?) then ([ya])
  |Sistem|
  :Menampilkan formulir dengan alamat
  dan pratinjau lokasi terisi;
  repeat
    |Pelaku UMKM|
    :Mengisi label, kategori,
    dan alamat;
    :Memilih Simpan;
    |Sistem|
    :Memvalidasi data wajib;
  repeat while (Data lengkap?) is ([tidak])
  ->[ya];
  :Menyimpan alamat;
  :Menampilkan daftar alamat terbaru;
else ([batal])
  |Sistem|
  :Kembali tanpa menyimpan;
endif
|Pelaku UMKM|
stop
@enduml
```

### UC15 — Mengubah Alamat Tersimpan

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
title UC15 - Mengubah Alamat Tersimpan
|Pelaku UMKM|
|Sistem|
|Pelaku UMKM|
start
:Memilih ubah pada detail alamat;
|Sistem|
:Menampilkan formulir terisi
dan pratinjau lokasi;
repeat
  |Pelaku UMKM|
  :Mengubah label, kategori,
  atau alamat;
  if (Ingin mengubah lokasi?) then ([ya])
    :Menentukan lokasi baru di peta (UC17);
    |Sistem|
    :Memperbarui alamat dan
    pratinjau lokasi;
  else ([tidak])
  endif
  |Pelaku UMKM|
  :Memilih Simpan;
  |Sistem|
  :Memvalidasi data wajib;
repeat while (Data lengkap?) is ([tidak])
->[ya];
:Menyimpan perubahan;
:Menampilkan daftar alamat terbaru;
stop
@enduml
```

### UC16 — Menghapus Alamat Tersimpan

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
title UC16 - Menghapus Alamat Tersimpan
|Pelaku UMKM|
|Sistem|
|Pelaku UMKM|
start
:Memilih hapus pada detail alamat;
|Sistem|
:Meminta konfirmasi;
|Pelaku UMKM|
if (Mengonfirmasi?) then ([ya])
  |Sistem|
  :Menghapus alamat;
  :Menampilkan daftar alamat terbaru;
else ([tidak])
  |Sistem|
  :Membatalkan penghapusan;
endif
|Pelaku UMKM|
stop
@enduml
```

Titik awal atau titik akhir yang sudah tersalin ke riwayat tidak ikut berubah.

### UC17 — Menentukan Lokasi di Peta

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
title UC17 - Menentukan Lokasi di Peta
|Pelaku UMKM|
|Sistem|
|Layanan Peta|
|Pelaku UMKM|
start
:Membuka peta;
|Sistem|
:Menampilkan peta dan kolom pencarian;
|Pelaku UMKM|
repeat
  :Menggeser pin, mencari alamat,
  atau memakai lokasi perangkat;
  |Sistem|
  :Meminta alamat perkiraan;
  |Layanan Peta|
  :Mengembalikan alamat perkiraan;
  |Sistem|
  :Menampilkan pin dan alamat perkiraan;
  |Pelaku UMKM|
repeat while (Lokasi sudah sesuai?) is ([tidak])
->[ya];
if (Mengonfirmasi?) then ([ya])
  |Sistem|
  :Mengembalikan koordinat dan alamat
  ke proses pemanggil;
else ([batal])
  |Sistem|
  :Menutup peta tanpa
  mengembalikan titik;
endif
|Pelaku UMKM|
stop
@enduml
```

### UC18 dan UC19 — Mengatur Konsumsi dan Harga BBM

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
title UC18, UC19 - Mengatur Konsumsi dan Harga BBM
|Pelaku UMKM|
|Sistem|
|Pelaku UMKM|
start
:Membuka Pengaturan Kendaraan;
|Sistem|
:Menampilkan konsumsi dan harga BBM
saat ini beserta pilihan cepat;
repeat
  |Pelaku UMKM|
  :Memilih pilihan cepat atau
  mengisi nilai manual;
  :Memilih Simpan Perubahan;
  |Sistem|
  :Memvalidasi nilai;
repeat while (Konsumsi > 0 dan harga >= 0?) is ([tidak])
->[ya];
:Menyimpan pengaturan;
:Menampilkan konfirmasi;
if (Dibuka dari halaman hasil?) then ([ya])
  :Kembali ke halaman hasil;
else ([tidak])
endif
stop
@enduml
```

### UC20 dan UC21 — Melihat dan Mengubah Profil

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
title UC20, UC21 - Melihat dan Mengubah Profil
|Pelaku UMKM|
|Sistem|
|Pelaku UMKM|
start
:Membuka menu Profil;
|Sistem|
:Menampilkan nama, email, dan menu;
|Pelaku UMKM|
if (Memilih Ubah Profil?) then ([ya])
  |Sistem|
  :Menampilkan formulir profil;
  repeat
    |Pelaku UMKM|
    :Mengubah nama dan, bila perlu,
    kata sandi;
    :Memilih Simpan Perubahan;
    |Sistem|
    :Memvalidasi data;
  repeat while (Valid?) is ([tidak])
  ->[ya];
  :Menyimpan perubahan;
  :Menampilkan profil terbaru;
else ([tidak])
endif
stop
@enduml
```

Validasi pada perubahan kata sandi mencakup pemeriksaan kata sandi saat ini melalui layanan autentikasi.

### UC22–UC27 — Menyusun dan Mengonfirmasi Rencana Kunjungan

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
title UC22-UC27 - Menyusun dan Mengonfirmasi Rencana Kunjungan
|Pelaku UMKM|
|Sistem|
|Pelaku UMKM|
start
:Membuka rencana kunjungan;
|Sistem|
if (Ada draf aktif?) then ([ya])
  :Menampilkan langkah terakhir
  dan jumlah pelanggan terpilih;
  |Pelaku UMKM|
  if (Pilihan?) then ([lanjutkan])
    |Sistem|
    :Membuka langkah terakhir draf;
    note right: Alur berlanjut dari langkah tersebut.
    detach
  else ([buat baru])
    :Mengonfirmasi penggantian draf;
  endif
else ([tidak])
endif
|Sistem|
:Menyiapkan draf rencana baru;
:Menampilkan pilihan titik awal;
|Pelaku UMKM|
switch (Cara menentukan titik awal?)
case ([lokasi perangkat])
  :Mengizinkan akses lokasi;
case ([alamat tersimpan])
  :Memilih alamat tersimpan (UC23);
case ([peta])
  :Menentukan lokasi di peta (UC17);
endswitch
|Sistem|
:Menetapkan titik awal pada draf;
:Menampilkan daftar pelanggan;
repeat
  |Pelaku UMKM|
  :Mencentang pelanggan
  (dapat mencari atau menambah baru);
  :Memilih Lanjut;
  |Sistem|
  :Memeriksa jumlah pelanggan terpilih;
repeat while (Terpilih 1-50 pelanggan?) is ([tidak])
->[ya];
:Menyimpan pilihan pada draf;
:Menampilkan pilihan titik akhir;
|Pelaku UMKM|
if (Titik akhir?) then ([sama dengan titik awal])
else ([lokasi lain])
  :Memilih lokasi perangkat,
  alamat tersimpan, atau peta;
endif
|Sistem|
:Menetapkan titik akhir pada draf;
:Menampilkan ringkasan rencana;
|Pelaku UMKM|
while (Ingin mengubah bagian rencana?) is ([ya])
  :Memilih Ubah atau Tambah Pelanggan;
  |Sistem|
  :Mencatat kondisi rencana dan membuka
  langkah terkait dalam mode ubah (UC26);
  |Pelaku UMKM|
  :Menentukan nilai baru;
  if (Pilihan?) then ([Simpan Perubahan])
    |Sistem|
    :Menyimpan perubahan pada draf yang sama;
  else ([Kembali])
    |Sistem|
    :Meminta konfirmasi bila ada perubahan,
    lalu memulihkan rencana seperti sebelum diubah;
  endif
  :Menampilkan ringkasan terbaru;
  |Pelaku UMKM|
endwhile ([tidak])
:Memilih Optimasi Rute;
|Sistem|
if (Rencana lengkap?) then ([ya])
  :Menjalankan optimasi rute (UC28);
else ([tidak])
  :Menunjukkan bagian yang
  belum lengkap;
endif
stop
@enduml
```

### UC28 dan UC29 — Mengoptimalkan Rute

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
title UC28, UC29 - Mengoptimalkan Rute
|Pelaku UMKM|
|Sistem|
|Layanan Peta|
|Pelaku UMKM|
start
:Memilih Optimasi Rute;
|Sistem|
:Mengirim koordinat titik awal,
pelanggan, dan titik akhir;
|Layanan Peta|
:Menghitung matriks jarak
dan durasi jalan;
|Sistem|
if (Matriks tersedia dan
semua titik terhubung?) then ([ya])
  :Menjalankan ACO untuk mencari
  urutan kunjungan terbaik;
  :Menyusun lokasi kunjungan berurutan;
  |Layanan Peta|
  :Menghitung garis rute
  sesuai urutan;
  |Sistem|
  if (Garis rute tersedia?) then ([ya])
    :Menghitung estimasi jarak,
    durasi, BBM, dan biaya;
    :Menyimpan rencana kunjungan
    sebagai riwayat;
    :Menampilkan hasil rute (UC30);
  else ([tidak])
    :Menampilkan pesan gagal
    memperoleh rute;
  endif
else ([tidak])
  :Menampilkan pesan lokasi
  tidak terhubung jalan;
endif
stop
@enduml
```

Pada mode akun, riwayat disimpan di server. Pada mode tamu, riwayat disimpan di perangkat. Jika optimasi gagal, tidak ada riwayat yang disimpan.

### UC30 dan UC31 — Melihat Hasil dan Estimasi

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
title UC30, UC31 - Melihat Hasil dan Estimasi
|Pelaku UMKM|
|Sistem|
start
:Menampilkan peta dengan garis rute
dan penanda bernomor;
:Menampilkan urutan lokasi kunjungan;
:Menghitung dan menampilkan estimasi
jarak, durasi, BBM, dan biaya (UC31);
|Pelaku UMKM|
if (Ingin mengubah pengaturan kendaraan?) then ([ya])
  :Mengubah konsumsi atau
  harga BBM (UC18/UC19);
  |Sistem|
  :Menghitung ulang estimasi tampilan;
  note right
    Riwayat tersimpan
    tidak berubah.
  end note
else ([tidak])
endif
|Pelaku UMKM|
if (Ingin membuka navigasi?) then ([ya])
  :Membuka navigasi eksternal (UC32);
else ([tidak])
endif
stop
@enduml
```

### UC32 — Membuka Rute di Navigasi Eksternal

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
title UC32 - Membuka Rute di Navigasi Eksternal
|Pelaku UMKM|
|Sistem|
|Pelaku UMKM|
start
:Memilih tombol navigasi pada hasil
atau detail riwayat;
|Sistem|
:Menampilkan panel navigasi
berisi urutan lokasi;
|Pelaku UMKM|
if (Pilihan?) then ([satu tujuan - UC32a])
  :Memilih lokasi kunjungan tujuan;
  |Sistem|
  if (Moda sudah dipilih pada rencana ini?) then ([ya])
    :Menampilkan moda yang tersimpan;
  else ([tidak])
    |Pelaku UMKM|
    :Memilih moda Motor atau Mobil;
    |Sistem|
    :Menyimpan moda untuk rencana ini;
  endif
  :Membuka Google Maps dari lokasi
  saat ini menuju lokasi tersebut
  dengan moda yang dipilih;
else ([salin tautan - UC32b])
  |Pelaku UMKM|
  :Memilih Salin tautan rute;
  |Sistem|
  :Membagi urutan lokasi menjadi
  bagian berisi maksimal 10 titik;
  :Menyalin tautan Google Maps
  tiap bagian ke papan klip;
  if (Berhasil disalin?) then ([ya])
    :Menampilkan konfirmasi;
  else ([tidak])
  endif
endif
|Pelaku UMKM|
stop
@enduml
```

Google Maps dapat memilih jalan yang berbeda dari garis rute hasil optimasi.

### UC33 — Melihat Riwayat

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
title UC33 - Melihat Riwayat
|Pelaku UMKM|
|Sistem|
|Pelaku UMKM|
start
:Membuka menu Riwayat;
|Sistem|
:Memuat rencana tersimpan;
if (Ada riwayat?) then ([ya])
  :Menampilkan daftar riwayat
  per tanggal;
  |Pelaku UMKM|
  while (Ingin mencari?) is ([ya])
    :Mengetik kata kunci;
    |Sistem|
    :Menyaring daftar riwayat;
    |Pelaku UMKM|
  endwhile ([tidak])
  if (Aksi berikutnya?) then ([lihat detail])
    :Membuka detail riwayat (UC34);
  else ([hapus])
    :Menghapus riwayat (UC35);
  endif
else ([tidak])
  |Sistem|
  :Menampilkan ajakan
  membuat rencana;
endif
|Sistem|
stop
@enduml
```

### UC34 — Melihat Detail Riwayat

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
title UC34 - Melihat Detail Riwayat
|Pelaku UMKM|
|Sistem|
|Pelaku UMKM|
start
:Memilih satu riwayat;
|Sistem|
:Memuat rencana kunjungan
dan lokasi kunjungannya;
if (Rencana ditemukan?) then ([ya])
  :Menampilkan peta dan
  urutan lokasi kunjungan;
  :Menampilkan estimasi tersimpan;
  :Menghitung perkiraan waktu tiba
  per lokasi;
  |Pelaku UMKM|
  if (Ingin membuka navigasi?) then ([ya])
    :Membuka navigasi eksternal (UC32);
  else ([tidak])
  endif
else ([tidak])
  |Sistem|
  :Menampilkan pesan dan
  kembali ke daftar;
endif
|Sistem|
stop
@enduml
```

Perkiraan waktu tiba dihitung dari waktu pembuatan rencana ditambah akumulasi durasi segmen. Nilai ini bukan jadwal tersimpan. Bila data pelanggan asal sudah dihapus, lokasi tetap ditampilkan dari salinan data.

### UC35 — Menghapus Riwayat

```plantuml
@startuml
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
title UC35 - Menghapus Riwayat
|Pelaku UMKM|
|Sistem|
|Pelaku UMKM|
start
:Memilih hapus pada satu atau
beberapa riwayat;
|Sistem|
:Meminta konfirmasi;
|Pelaku UMKM|
if (Mengonfirmasi?) then ([ya])
  |Sistem|
  :Menghapus rencana beserta
  lokasi kunjungannya;
  :Menampilkan daftar riwayat terbaru;
else ([tidak])
  |Sistem|
  :Membatalkan penghapusan;
endif
|Pelaku UMKM|
stop
@enduml
```

Penghapusan riwayat tidak mengubah data pelanggan maupun alamat tersimpan.
