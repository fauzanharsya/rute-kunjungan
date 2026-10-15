#### 3.3.2.3 Use Case Description

Deskripsi berikut menggunakan pendekatan tujuan aktor (actor-goal). Setiap use case menjelaskan siapa yang bertindak, apa tujuannya, kondisi awal, pemicu, alur utama bernomor, alternatif yang merujuk langkah, dan keadaan akhir.

---

### UC1 — Menggunakan Aplikasi sebagai Tamu
- **Aktor:** Pelaku UMKM
- **Tujuan:** Menggunakan aplikasi tanpa membuat akun
- **Prasyarat:** Belum masuk sebagai pengguna terdaftar
- **Pemicu:** Memilih untuk melanjutkan sebagai tamu
- **Alur Utama:**
  1. Sistem menawarkan pilihan masuk, daftar, atau lanjut sebagai tamu
  2. Pelaku memilih lanjut sebagai tamu
  3. Sistem menjelaskan bahwa data hanya tersimpan di perangkat
  4. Pelaku menyetujui
  5. Sistem menyiapkan ruang kerja tamu
  6. Pelaku diarahkan ke beranda dengan kemampuan kelola data lokal
- **Alternatif:**
  - 4a. Pelaku membatalkan → tetap di halaman awal
  - 5a. Penyimpanan lokal tidak tersedia → sistem menampilkan informasi keterbatasan
- **Pasca-kondisi:** Pelaku dapat mengelola pelanggan, alamat, pengaturan, dan riwayat secara lokal
- **Relasi:** —

### UC2 — Mendaftar Akun
- **Aktor:** Pelaku UMKM
- **Tujuan:** Membuat akun agar data dapat tersimpan dan diakses lintas perangkat
- **Prasyarat:** Memiliki alamat email yang valid
- **Pemicu:** Memilih daftar akun baru
- **Alur Utama:**
  1. Sistem menampilkan formulir nama, email, kata sandi, konfirmasi kata sandi
  2. Pelaku mengisi data
  3. Sistem memvalidasi kelengkapan dan format
  4. Sistem memproses pendaftaran
  5. Jika verifikasi email diperlukan, sistem meminta pelaku memeriksa email dan mengikuti tautan konfirmasi
  6. Akun dibuat dan profil disiapkan
  7. Jika ada data tamu yang tersimpan, sistem menawarkan penyalinan ke akun
  8. Pelaku menyetujui atau menolak penawaran
  9. Sistem melanjutkan ke beranda dalam keadaan masuk
- **Alternatif:**
  - 3a. Data tidak valid → sistem menampilkan pesan perbaikan
  - 4a. Email sudah terdaftar atau gagal → sistem menampilkan informasi untuk memeriksa kembali
  - 7a. Tidak ada data tamu → langkah penawaran dilewati
- **Pasca-kondisi:** Akun tersedia; data tamu yang disalin (jika disetujui) tersedia di akun dengan identitas baru
- **Relasi:** Diperluas oleh UC5 bila ada data tamu yang tersimpan

### UC3 — Masuk ke Akun
- **Aktor:** Pelaku UMKM
- **Tujuan:** Mengakses data yang tersimpan di akun
- **Prasyarat:** Akun sudah terdaftar
- **Pemicu:** Memilih masuk
- **Alur Utama:**
  1. Sistem menampilkan formulir email/kata sandi dan pilihan masuk dengan Google
  2. Pelaku memilih salah satu metode
  3. Sistem memverifikasi kredensial atau menyelesaikan otorisasi Google
  4. Sistem menyiapkan sesi masuk dan profil
  5. Jika ada data tamu yang tersimpan, sistem menawarkan penyalinan (seperti UC2 langkah 7–8)
  6. Pelaku diarahkan ke beranda
- **Alternatif:**
  - 3a. Kredensial tidak sesuai → sistem menampilkan pesan untuk memeriksa kembali
  - 3b. Otorisasi Google gagal → sistem menampilkan informasi kegagalan
- **Pasca-kondisi:** Sesi masuk aktif
- **Relasi:** Diperluas oleh UC5

### UC4 — Memulihkan Kata Sandi
- **Aktor:** Pelaku UMKM
- **Tujuan:** Mendapatkan akses kembali bila lupa kata sandi
- **Prasyarat:** —
- **Pemicu:** Memilih lupa kata sandi
- **Alur Utama:**
  1. Pelaku memasukkan email
  2. Sistem menampilkan konfirmasi netral tanpa mengungkapkan apakah email terdaftar
  3. Jika email terdaftar, pelaku menerima tautan dan mengikuti tautan untuk menetapkan kata sandi baru
  4. Sistem mengonfirmasi keberhasilan
- **Alternatif:** Tautan kedaluwarsa atau tidak valid → sistem menampilkan informasi untuk mengulang permintaan
- **Pasca-kondisi:** Kata sandi baru dapat digunakan untuk masuk (jika tautan valid)
- **Relasi:** Standalone

### UC5 — Menyalin Data Tamu ke Akun
- **Aktor:** Pelaku UMKM
- **Tujuan:** Memindahkan data yang dibuat sebagai tamu ke akun
- **Prasyarat:** Ada data tamu dan pelaku baru masuk atau mendaftar. Data tamu berarti pelanggan, alamat tersimpan, riwayat, atau pengaturan yang telah disimpan.
- **Pemicu:** Sistem menawarkan penyalinan setelah masuk/daftar
- **Alur Utama:**
  1. Sistem menawarkan penyalinan
  2. Pelaku menyetujui
  3. Sistem menyalin pelanggan, alamat tersimpan, dan riwayat dengan identitas baru, serta menyalin pengaturan hanya jika akun belum memilikinya. Draf aktif tidak disalin dan data tamu tetap tersimpan di perangkat.
  4. Sistem mencatat bahwa penyalinan telah dilakukan; penyalinan yang sama tidak diulang, penyalinan dengan perubahan akan ditolak
- **Alternatif:** Pelaku menolak → data tetap terpisah; tidak ada data tamu → penawaran tidak muncul
- **Pasca-kondisi:** Data yang disetujui tersedia di akun; data tamu di perangkat tetap ada.
- **Relasi:** Memperluas UC2 dan UC3 secara opsional

### UC6 — Keluar dari Akun
- **Aktor:** Pelaku UMKM
- **Tujuan:** Mengakhiri sesi pada perangkat
- **Prasyarat:** Sedang masuk atau menggunakan mode tamu
- **Pemicu:** Memilih keluar
- **Alur Utama:**
  1. Pelaku memilih keluar
  2. Sistem meminta konfirmasi
  3. Pelaku mengonfirmasi
  4. Jika mode tamu: sistem membersihkan data lokal tamu dan mengarahkan ke halaman awal
  5. Jika mode akun dan berhasil: sistem mengakhiri sesi dan mengarahkan ke halaman awal
- **Alternatif:**
  - 3a. Pelaku membatalkan → tetap di profil
  - 5a. Mode akun dan jaringan gagal → sistem menampilkan pesan kesalahan dan menawarkan coba lagi; sesi tidak diakhiri (pasca-kondisi gagal)
- **Pasca-kondisi (berhasil):** Tidak ada sesi aktif di perangkat
- **Relasi:** Standalone dengan prasyarat profil

### UC7 — Melihat Daftar Pelanggan
- **Aktor:** Pelaku UMKM
- **Tujuan:** Meninjau pelanggan yang sudah tercatat
- **Prasyarat:** —
- **Pemicu:** Membuka menu pelanggan
- **Alur Utama:**
  1. Sistem menampilkan daftar pelanggan dengan nama dan alamat
  2. Sistem menyediakan pencarian dan aksi tambah
- **Alternatif:** Daftar kosong → sistem menampilkan ajakan menambah pelanggan
- **Pasca-kondisi:** Daftar terlihat
- **Relasi:** Standalone

### UC8 — Menambah Pelanggan
- **Aktor:** Pelaku UMKM
- **Tujuan:** Mencatat pelanggan baru
- **Prasyarat:** —
- **Pemicu:** Memilih tambah pelanggan
- **Alur Utama:**
  1. Sistem membantu penentuan lokasi di peta (UC17)
  2. Sistem menampilkan formulir dengan alamat terisi awal
  3. Pelaku melengkapi nama, alamat, telepon, catatan
  4. Sistem memvalidasi kelengkapan
  5. Sistem menyimpan pelanggan
- **Alternatif:** Pelaku membatalkan di peta atau formulir → kembali tanpa menyimpan; lokasi tidak terpetakan → pelaku melengkapi alamat secara manual
- **Pasca-kondisi:** Pelanggan baru tersedia di daftar; jika dipanggil dari pemilihan kunjungan, pelanggan tersebut terpilih otomatis
- **Relasi:** Memerlukan UC17 (include)

### UC9 — Mengubah Data Pelanggan
- **Aktor:** Pelaku UMKM
- **Tujuan:** Memperbarui informasi pelanggan
- **Prasyarat:** Pelanggan ada dalam daftar
- **Pemicu:** Memilih ubah pada pelanggan
- **Alur Utama:**
  1. Sistem menampilkan formulir terisi dan pratinjau lokasi
  2. Pelaku mengubah nama, alamat, atau detail lain; bila ingin mengubah titik, memilih peta (opsional)
  3. Jika memilih peta, sistem membantu penentuan lokasi (UC17) dan memperbarui alamat
  4. Sistem memvalidasi dan menyimpan perubahan
- **Alternatif:** Pelaku membatalkan → tidak ada perubahan
- **Pasca-kondisi:** Data pelanggan terbaru tersimpan
- **Relasi:** Standalone, dapat menggunakan UC17 secara opsional

### UC10 — Menghapus Pelanggan
- **Aktor:** Pelaku UMKM
- **Tujuan:** Menghapus pelanggan yang tidak relevan
- **Prasyarat:** Pelanggan ada dalam daftar
- **Pemicu:** Memilih hapus pada pelanggan
- **Alur Utama:**
  1. Pelaku memilih hapus
  2. Sistem meminta konfirmasi
  3. Pelaku mengonfirmasi
  4. Jika mode tamu dan pelanggan terpilih dalam draf aktif, sistem menolak dengan penjelasan; jika mode akun, tidak ada pemeriksaan draf aktif
  5. Jika tidak ditolak, sistem menghapus data master pelanggan
  6. Sistem memperbarui daftar
- **Alternatif:**
  - 4a. Pelaku membatalkan → tidak ada perubahan
  - 4b. Tamu dan terpilih dalam draf → sistem menampilkan pesan penolakan
- **Pasca-kondisi:** Daftar pelanggan terperbarui; salinan data pada riwayat tetap utuh
- **Relasi:** Standalone

### UC11 — Melihat Detail Pelanggan
- **Aktor:** Pelaku UMKM
- **Tujuan:** Melihat informasi lengkap pelanggan
- **Prasyarat:** Pelanggan ada
- **Pemicu:** Memilih salah satu pelanggan
- **Alur Utama:**
  1. Pelaku memilih salah satu pelanggan
  2. Sistem menampilkan detail dan pratinjau lokasi
  3. Sistem menyediakan aksi ubah dan hapus
- **Alternatif:** Pelanggan tidak ditemukan → sistem menampilkan informasi dan kembali ke daftar
- **Pasca-kondisi:** Detail terlihat
- **Relasi:** Standalone

### UC12 — Mencari Pelanggan
- **Aktor:** Pelaku UMKM
- **Tujuan:** Menemukan pelanggan dengan cepat
- **Prasyarat:** Ada daftar pelanggan
- **Pemicu:** Memasukkan kata kunci pencarian
- **Alur Utama:**
  1. Pelaku memasukkan kata kunci
  2. Sistem menyaring daftar berdasarkan nama/alamat secara langsung
- **Alternatif:** Hasil pencarian kosong → sistem menampilkan informasi tidak ada hasil; kata kunci kosong menampilkan kembali daftar
- **Pasca-kondisi:** Daftar tersaring terlihat
- **Relasi:** Standalone

### UC13 — Melihat Daftar Alamat Tersimpan
- **Aktor:** Pelaku UMKM
- **Tujuan:** Meninjau alamat yang sering dipakai
- **Prasyarat:** —
- **Pemicu:** Membuka menu alamat tersimpan
- **Alur Utama:**
  1. Sistem menampilkan daftar alamat dengan label
  2. Sistem menyediakan aksi tambah
- **Alternatif:** Daftar kosong → sistem menampilkan ajakan menambah alamat
- **Pasca-kondisi:** Daftar alamat terlihat
- **Relasi:** Standalone

### UC14 — Menambah Alamat Tersimpan
- **Aktor:** Pelaku UMKM
- **Tujuan:** Menyimpan alamat baru
- **Prasyarat:** —
- **Pemicu:** Memilih tambah alamat
- **Alur Utama:**
  1. Sistem membantu penentuan lokasi di peta (UC17)
  2. Pelaku melengkapi label dan alamat
  3. Sistem menyimpan alamat
- **Alternatif:** Pelaku membatalkan pemilihan lokasi atau formulir → tidak ada alamat baru
- **Pasca-kondisi:** Alamat baru tersedia
- **Relasi:** Memerlukan UC17 (include)

### UC15 — Mengubah Alamat Tersimpan
- **Aktor:** Pelaku UMKM
- **Tujuan:** Memperbarui alamat tersimpan
- **Prasyarat:** Alamat ada dalam daftar
- **Pemicu:** Memilih ubah pada alamat
- **Alur Utama:**
  1. Sistem menampilkan formulir terisi dan pratinjau lokasi
  2. Pelaku mengubah label, kategori, atau alamat; bila ingin mengubah titik, memilih peta (opsional)
  3. Jika memilih peta, sistem membantu penentuan lokasi (UC17) dan memperbarui alamat
  4. Sistem memvalidasi dan menyimpan perubahan
- **Alternatif:** Pelaku membatalkan → tidak ada perubahan
- **Pasca-kondisi:** Alamat terbaru tersimpan
- **Relasi:** Standalone, dapat menggunakan UC17 secara opsional

### UC16 — Menghapus Alamat Tersimpan
- **Aktor:** Pelaku UMKM
- **Tujuan:** Menghapus alamat yang tidak diperlukan
- **Prasyarat:** Alamat ada dalam daftar
- **Pemicu:** Memilih hapus pada alamat
- **Alur Utama:**
  1. Pelaku memilih hapus
  2. Sistem meminta konfirmasi
  3. Pelaku mengonfirmasi
  4. Sistem menghapus alamat tersimpan; titik yang sudah disalin ke rencana tetap ada dan tidak perlu diperbaiki
- **Alternatif:** 3a. Pelaku membatalkan → tidak ada perubahan
- **Pasca-kondisi:** Daftar alamat terperbarui; salinan titik pada rencana tidak berubah
- **Relasi:** Standalone

### UC17 — Menentukan Lokasi di Peta
- **Aktor:** Pelaku UMKM
- **Aktor pendukung:** Layanan Peta
- **Tujuan:** Menentukan lokasi yang diperlukan oleh proses terkait
- **Prasyarat:** Pelaku sedang menentukan atau mengubah lokasi dalam proses terkait
- **Pemicu:** Memilih penentuan lokasi melalui peta
- **Alur Utama:**
  1. Sistem menampilkan peta dan kotak pencarian
  2. Pelaku dapat menggeser pin, mencari alamat, atau memakai lokasi saat ini
  3. Sistem menampilkan perkiraan alamat untuk pin terpilih
  4. Pelaku mengonfirmasi lokasi
  5. Sistem mengembalikan lokasi terpilih kepada proses terkait
- **Alternatif:** Pelaku membatalkan → tidak ada titik yang dikembalikan
- **Pasca-kondisi:** Lokasi terpilih tersedia bagi proses terkait
- **Relasi:** Di-include oleh UC8 dan UC14; memperluas UC9, UC15, UC22, dan UC25 bila pelaku memilih peta

### UC18 — Atur Konsumsi BBM
- **Aktor:** Pelaku UMKM
- **Tujuan:** Mengatur konsumsi bahan bakar kendaraan (km/Liter) untuk estimasi biaya
- **Prasyarat:** —
- **Pemicu:** Membuka pengaturan kendaraan dan BBM
- **Alur Utama:**
  1. Sistem menampilkan pengaturan konsumsi saat ini dengan nilai yang tersimpan atau nilai baku
  2. Sistem menampilkan pilihan cepat: Motor Matic (45 km/L), Motor Bebek (55 km/L), Mobil (12 km/L), Mobil Box (8 km/L)
  3. Pelaku memilih preset atau mengisi manual nilai konsumsi
  4. Sistem memvalidasi konsumsi > 0
  5. Sistem menyimpan pengaturan
- **Alternatif:** Nilai tidak valid → sistem menampilkan pesan perbaikan
- **Pasca-kondisi:** Konsumsi terbaru tersimpan; estimasi berikutnya menggunakan nilai baru
- **Relasi:** Standalone

### UC19 — Atur Harga BBM per Liter
- **Aktor:** Pelaku UMKM
- **Tujuan:** Mengatur harga bahan bakar per liter untuk estimasi biaya
- **Prasyarat:** —
- **Pemicu:** Membuka pengaturan kendaraan dan BBM
- **Alur Utama:**
  1. Sistem menampilkan pengaturan harga saat ini dengan nilai yang tersimpan atau nilai baku
  2. Sistem menampilkan pilihan jenis BBM: Pertalite, Pertamax, Biosolar, Dexlite
  3. Pelaku memilih preset atau mengisi manual nilai harga
  4. Sistem memvalidasi harga >= 0
  5. Sistem menyimpan pengaturan
- **Alternatif:** Nilai tidak valid → sistem menampilkan pesan perbaikan
- **Pasca-kondisi:** Harga terbaru tersimpan; estimasi berikutnya menggunakan nilai baru
- **Relasi:** Standalone

### UC20 — Melihat Profil
- **Aktor:** Pelaku UMKM
- **Tujuan:** Meninjau informasi akun
- **Prasyarat:** —
- **Pemicu:** Membuka profil
- **Alur Utama:**
  1. Sistem menampilkan nama, email, dan menu terkait
- **Alternatif:** Mode tamu → sistem menampilkan profil tamu terbatas dan pilihan masuk
- **Pasca-kondisi:** Profil terlihat
- **Relasi:** Standalone

### UC21 — Mengubah Profil
- **Aktor:** Pelaku UMKM
- **Tujuan:** Memperbarui nama atau kata sandi
- **Prasyarat:** Profil ada
- **Pemicu:** Memilih ubah pada profil
- **Alur Utama:**
  1. Sistem menampilkan formulir nama (email tidak dapat diubah)
  2. Pelaku mengubah nama; bila ingin ganti kata sandi, mengisi kata sandi saat ini dan yang baru
  3. Sistem memvalidasi dan menyimpan
- **Alternatif:** Pelaku membatalkan → tidak ada perubahan
- **Pasca-kondisi:** Profil terbaru tersimpan
- **Relasi:** Standalone

### UC22 — Menentukan Titik Awal Perjalanan
- **Aktor:** Pelaku UMKM
- **Tujuan:** Menentukan titik keberangkatan dengan cepat dan akurat sebelum memulai perencanaan rute kunjungan
- **Prasyarat:** —
- **Pemicu:** Menekan tombol "Buat Rencana Kunjungan" pada halaman Beranda atau memulai langkah pertama (Step 1) pada halaman Rencana
- **Alur Utama:**
  1. Sistem menyiapkan draf rencana baru
  2. Sistem menampilkan halaman "Tentukan Titik Awal" dengan pilihan "Gunakan GPS Saat Ini", "Pilih Cepat" (alamat favorit), dan "Pilih dari Alamat Tersimpan"
  3. Pelaku memilih salah satu metode
  4. Jika memilih GPS, sistem meminta izin lokasi dan menetapkan koordinat; jika memilih alamat tersimpan, sistem menetapkan alamat terpilih; jika memilih peta, sistem membantu penentuan lokasi (UC17)
  5. Sistem menetapkan titik awal dan menampilkan informasi alamatnya
  6. Pelaku melanjutkan ke pemilihan pelanggan
- **Alternatif:** Izin lokasi ditolak → sistem menyarankan pemilihan manual; Pelaku membatalkan → kembali tanpa menyimpan titik awal
- **Pasca-kondisi:** Titik awal terisi pada draf rencana
- **Relasi:** Diperluas oleh UC23 bila memilih alamat tersimpan dan UC17 bila memilih peta

### UC23 — Memilih Alamat Tersimpan sebagai Titik Awal
- **Aktor:** Pelaku UMKM
- **Tujuan:** Memakai alamat yang sudah disimpan sebagai titik awal
- **Prasyarat:** Ada alamat tersimpan
- **Pemicu:** Membutuhkan titik awal dari daftar
- **Alur Utama:**
  1. Sistem menampilkan daftar alamat
  2. Pelaku memilih salah satu
  3. Sistem menetapkan pilihan sebagai titik awal
- **Alternatif:** Tidak ada alamat tersimpan → pelaku dapat menambah alamat atau memilih cara lain; proses pemilihan dibatalkan tanpa titik awal
- **Pasca-kondisi:** Titik awal terisi
- **Relasi:** Memperluas UC22

### UC24 — Memilih Pelanggan untuk Rencana
- **Aktor:** Pelaku UMKM
- **Tujuan:** Menentukan daftar tujuan kunjungan
- **Prasyarat:** Ada daftar pelanggan
- **Pemicu:** Melanjutkan dari titik awal
- **Alur Utama:**
  1. Sistem menampilkan daftar pelanggan dengan pilihan
  2. Pelaku mencentang pelanggan, dapat mencari atau menambah baru
  3. Sistem menampilkan ringkasan jumlah terpilih
  4. Pelaku melanjutkan
- **Alternatif:** Belum memilih minimal satu → sistem menampilkan pesan
- **Pasca-kondisi:** Daftar pelanggan terpilih tersimpan sebagai bagian dari draf rencana
- **Relasi:** Standalone, dapat memanggil UC8 dan UC12 secara opsional

### UC25 — Menentukan Titik Akhir
- **Aktor:** Pelaku UMKM
- **Tujuan:** Menetapkan tujuan akhir
- **Prasyarat:** Titik awal dan pelanggan sudah dipilih
- **Pemicu:** Melanjutkan dari pemilihan pelanggan
- **Alur Utama:**
  1. Sistem menawarkan titik awal yang sama, lokasi saat ini, alamat tersimpan, atau penentuan lokasi melalui peta (UC17)
  2. Pelaku memilih salah satu cara dan menentukan lokasi bila diperlukan
  3. Sistem menetapkan titik akhir
- **Alternatif:** Izin lokasi ditolak → sistem meminta pelaku memilih cara lain
- **Pasca-kondisi:** Titik akhir terisi, rencana siap ditinjau
- **Relasi:** Diperluas oleh UC17 bila pelaku memilih peta

### UC26 — Mengubah Rencana Kunjungan
- **Aktor:** Pelaku UMKM
- **Tujuan:** Memperbarui bagian rencana kunjungan saat meninjau
- **Prasyarat:** Draf rencana aktif sedang ditinjau pada UC27
- **Pemicu:** Memilih bagian rencana yang ingin diubah pada ringkasan
- **Alur Utama:**
  1. Pelaku memilih titik awal, daftar pelanggan, atau titik akhir untuk diubah
  2. Sistem menampilkan pilihan yang sesuai dengan bagian rencana tersebut
  3. Pelaku memilih titik atau pelanggan yang diinginkan
  4. Sistem memvalidasi pilihan dan memperbarui bagian terkait pada draf rencana yang sama
  5. Sistem menampilkan ringkasan rencana terbaru untuk ditinjau
- **Alternatif:** Pilihan tidak valid → sistem menjelaskan bagian yang perlu diperbaiki dan draf tetap dapat disunting; pelaku membatalkan perubahan → kembali ke ringkasan dengan draf aktif
- **Pasca-kondisi:** Bagian yang dipilih diperbarui pada draf aktif dan ringkasan terbaru terlihat; rencana belum dioptimasi
- **Relasi:** Memperluas UC27

### UC27 — Meninjau dan Mengonfirmasi Rencana
- **Aktor:** Pelaku UMKM
- **Tujuan:** Memastikan rencana sudah benar sebelum optimasi
- **Prasyarat:** Titik awal, pelanggan, titik akhir sudah terisi
- **Pemicu:** Menyelesaikan penentuan titik akhir
- **Alur Utama:**
  1. Sistem menampilkan ringkasan titik awal, daftar pelanggan, titik akhir
  2. Pelaku dapat memilih UC26 untuk mengubah titik awal, daftar pelanggan, atau titik akhir; saat mengubah daftar, pelaku juga dapat menambah pelanggan
  3. Pelaku meminta optimasi rute
- **Alternatif:** Data belum lengkap → sistem menahan aksi optimasi
- **Pasca-kondisi:** Rencana siap dioptimasi
- **Relasi:** Memerlukan UC28 (include), diperluas oleh UC26

### UC28 — Mengoptimalkan Rute
- **Aktor:** Pelaku UMKM
- **Tujuan:** Menghasilkan urutan kunjungan terbaik yang ditemukan
- **Prasyarat:** Rencana lengkap (titik awal, minimal satu pelanggan, titik akhir)
- **Pemicu:** Pelaku meminta optimasi pada UC27
- **Alur Utama:**
  1. Sistem memvalidasi kelengkapan rencana
  2. Sistem memperoleh jarak jalan antar titik (UC29)
  3. Jika ada titik tidak terhubung jalan, sistem menyampaikan informasi kegagalan secara umum
  4. Sistem menjalankan pencarian rute
  5. Sistem menyusun urutan lokasi kunjungan beserta jarak/durasi antar lokasi
  6. Sistem memperoleh garis rute untuk ditampilkan di peta
  7. Sistem menghitung estimasi jarak, durasi, kebutuhan bahan bakar dan biaya
  8. Sistem menyimpan hasil sebagai rencana tersimpan (untuk akun) atau riwayat lokal (untuk tamu)
- **Alternatif:** Kegagalan memperoleh jarak atau garis rute → sistem menyampaikan pesan informatif tanpa membuat rute
- **Pasca-kondisi:** Urutan optimal yang ditemukan tersedia untuk dilihat
- **Relasi:** Memerlukan UC29 (include)

### UC29 — Memperoleh Data Jarak dan Durasi Jalan
- **Aktor:** Layanan Peta sebagai pendukung UC28
- **Tujuan:** Mendapatkan jarak jalan nyata antar titik sebelum optimasi
- **Prasyarat:** Rencana lengkap tersedia
- **Pemicu:** Pelaku meminta optimasi pada UC28
- **Alur Utama:**
  1. Sistem meminta matriks jarak dan durasi jalan antar semua titik
  2. Layanan Peta mengembalikan matriks; sistem memeriksa keterhubungan dan menyampaikan kegagalan secara umum bila ada titik yang tidak terhubung
- **Alternatif:** Kegagalan memperoleh matriks → sistem menyampaikan pesan informatif
- **Pasca-kondisi:** Matriks jarak tersedia atau kegagalan disampaikan
- **Relasi:** Include dari UC28

### UC30 — Melihat Hasil Rute Optimal
- **Aktor:** Pelaku UMKM
- **Tujuan:** Memahami urutan dan peta rute
- **Prasyarat:** Ada hasil optimasi
- **Pemicu:** Optimasi berhasil
- **Alur Utama:**
  1. Sistem menampilkan peta dengan garis rute dan penanda bernomor
  2. Sistem menampilkan daftar urutan kunjungan dan estimasi perjalanan (UC31)
  3. Pelaku dapat membuka navigasi atau menyalin tautan rute
- **Alternatif:** Optimasi gagal memperoleh jarak jalan atau garis rute → sistem menyampaikan pesan informatif tanpa menampilkan hasil
- **Pasca-kondisi:** Hasil terlihat
- **Relasi:** Memerlukan UC31 (include), diperluas oleh UC32

### UC31 — Menampilkan Estimasi (BBM/biaya/waktu)
- **Aktor:** Pelaku UMKM
- **Tujuan:** Memperkirakan kebutuhan perjalanan
- **Prasyarat:** Ada hasil optimasi atau riwayat tersimpan
- **Pemicu:** Melihat hasil atau detail riwayat
- **Alur Utama:**
  1. Sistem menghitung kebutuhan bahan bakar = jarak / konsumsi dan biaya = kebutuhan * harga
  2. Pada layar hasil, sistem menampilkan jarak, durasi, kebutuhan bahan bakar, dan biaya
  3. Pada detail riwayat, sistem menampilkan hal yang sama ditambah perkiraan waktu tiba per lokasi kunjungan, diturunkan dari waktu pembuatan dan akumulasi durasi antar lokasi; ini bukan jadwal tersimpan atau janji kunjungan
  4. Jika pelaku mengubah pengaturan kendaraan, tampilan hasil dapat diperbarui, namun salinan riwayat tersimpan tidak berubah
- **Alternatif:** Pengaturan belum diisi → sistem menggunakan nilai baku untuk estimasi
- **Pasca-kondisi:** Estimasi terlihat
- **Relasi:** Di-include oleh UC30. Estimasi juga ditampilkan pada UC34 tanpa relasi include.

### UC32 — Membuka Rute di Navigasi Eksternal
- **Aktor:** Pelaku UMKM
- **Tujuan:** Melanjutkan perjalanan dengan bantuan navigasi eksternal
- **Prasyarat:** Ada hasil optimasi atau detail riwayat
- **Pemicu:** Memilih navigasi atau salin pada hasil atau riwayat
- **Alur Utama:**
  1. Sistem menampilkan pilihan navigasi
  2. Pelaku memilih salah satu sub-tujuan (UC32a atau UC32b)
- **Alternatif:** Pelaku membatalkan → tidak ada navigasi atau tautan yang dibuka
- **Pasca-kondisi:** Navigasi atau tautan tersedia
- **Relasi:** Memperluas UC30 dan UC34; diperluas oleh UC32a dan UC32b

### UC32a — Menavigasi Satu Tujuan
- **Aktor:** Pelaku UMKM
- **Tujuan:** Bernavigasi ke satu lokasi kunjungan dari lokasi saat ini
- **Prasyarat:** Ada hasil atau detail riwayat
- **Pemicu:** Memilih satu lokasi kunjungan
- **Alur Utama:**
  1. Pelaku memilih satu lokasi kunjungan
  2. Sistem membuka navigasi dari lokasi saat ini ke tujuan tersebut
- **Alternatif:** Pelaku membatalkan sebelum navigasi dibuka → tetap pada hasil atau detail riwayat
- **Pasca-kondisi:** Navigasi ditampilkan
- **Relasi:** Memperluas UC32

### UC32b — Menyalin Tautan Rute Bertahap
- **Aktor:** Pelaku UMKM
- **Tujuan:** Menyalin tautan yang mempertahankan semua lokasi kunjungan untuk pratinjau
- **Prasyarat:** Ada hasil atau detail riwayat
- **Pemicu:** Memilih salin tautan rute
- **Alur Utama:**
  1. Pelaku memilih salin tautan rute
  2. Sistem menyiapkan tautan yang mempertahankan urutan semua lokasi kunjungan secara bertahap
  3. Sistem menyalin tautan ke papan klip
- **Alternatif:** Penyalinan ke papan klip gagal → sistem tidak menampilkan konfirmasi keberhasilan; aksi salin tetap tersedia
- **Pasca-kondisi:** Tautan tersalin jika penyalinan berhasil
- **Relasi:** Memperluas UC32

### UC33 — Melihat Riwayat
- **Aktor:** Pelaku UMKM
- **Tujuan:** Meninjau rencana terdahulu
- **Prasyarat:** —
- **Pemicu:** Membuka menu riwayat
- **Alur Utama:**
  1. Sistem menampilkan daftar riwayat yang dikelompokkan per tanggal dengan ringkasan
  2. Pelaku dapat mencari atau menghapus riwayat
- **Alternatif:** Belum ada riwayat → sistem menampilkan ajakan membuat rencana
- **Pasca-kondisi:** Daftar terlihat
- **Relasi:** Standalone

### UC34 — Melihat Detail Riwayat
- **Aktor:** Pelaku UMKM
- **Tujuan:** Melihat kembali rincian rencana lampau
- **Prasyarat:** Ada riwayat tersimpan
- **Pemicu:** Memilih salah satu riwayat
- **Alur Utama:**
  1. Pelaku memilih salah satu riwayat
  2. Sistem menampilkan salinan data rencana yang tersimpan: titik awal/akhir, urutan, estimasi, dan peta
  3. Jika suatu lokasi kunjungan pada salinan data tidak memiliki identitas pelanggan tertaut, sistem menampilkan penanda bahwa informasi pelanggan tidak tersedia; salinan arsip tetap utuh
- **Alternatif:** Riwayat tidak ditemukan → sistem menampilkan pesan dan kembali ke daftar
- **Pasca-kondisi:** Detail rencana tersimpan terlihat
- **Relasi:** Diperluas oleh UC32 untuk navigasi atau penyalinan tautan

### UC35 — Menghapus Riwayat
- **Aktor:** Pelaku UMKM
- **Tujuan:** Merapikan daftar riwayat
- **Prasyarat:** Ada riwayat
- **Pemicu:** Memilih hapus pada riwayat
- **Alur Utama:**
  1. Pelaku memilih hapus, sistem meminta konfirmasi
  2. Pelaku mengonfirmasi, sistem menghapus riwayat
- **Alternatif:** Pelaku membatalkan → tidak ada perubahan
- **Pasca-kondisi:** Daftar terperbarui
- **Relasi:** Standalone

### Batasan Layanan
- Tidak tersedia impor CSV, pelacakan posisi real-time, daftar cek kunjungan, atau penjadwalan keberangkatan. Sistem berfokus pada perencanaan dan optimasi rute.
- Perkiraan waktu tiba per lokasi kunjungan hanya ditampilkan pada detail riwayat sebagai informasi turunan untuk membantu perencanaan, bukan sebagai jadwal yang disimpan atau dijanjikan.
