#### 3.3.2.3 Use Case Description

Deskripsi use case mengikuti format Dennis, Wixom, dan Tegarden yang terdiri atas tiga bagian: informasi umum (*overview*), relasi (*relationships*), dan alur kejadian (*flow of events*) yang memuat alur normal, subflow, serta alur alternatif/pengecualian. Langkah pada alur normal diberi nomor agar alur alternatif dapat merujuk langkah yang menjadi titik percabangannya. Pada mode tamu, data disimpan di perangkat. Pada mode akun, data disimpan di server.

---

### UC1 — Menggunakan Aplikasi sebagai Tamu

- **Use Case Name:** Menggunakan Aplikasi sebagai Tamu
- **ID:** UC1
- **Importance Level:** High
- **Primary Actor:** Pelaku UMKM
- **Use Case Type:** Detail, Essential
- **Stakeholders and Interests:**
  - Pelaku UMKM: ingin mencoba seluruh fitur aplikasi tanpa membuat akun.
  - Sistem: perlu menjelaskan bahwa data tamu hanya tersimpan di perangkat dan tidak tersinkron ke perangkat lain.
- **Brief Description:** Use case ini menjelaskan cara pelaku memakai aplikasi tanpa akun. Pelanggan, alamat tersimpan, pengaturan kendaraan, draf rencana, dan riwayat disimpan di perangkat.
- **Trigger:** Pelaku memilih "Lanjut sebagai Tamu" pada halaman awal.
- **Type:** External
- **Relationships:**
  - Association: Pelaku UMKM
  - Include: —
  - Extend: —
  - Generalization: —
- **Normal Flow of Events:**
  1. Sistem menampilkan pilihan masuk, daftar, atau lanjut sebagai tamu.
  2. Pelaku memilih lanjut sebagai tamu.
  3. Sistem menjelaskan bahwa data tamu hanya tersimpan di perangkat.
  4. Pelaku menyetujui penjelasan tersebut.
  5. Sistem menyiapkan ruang kerja tamu di perangkat.
  6. Sistem menampilkan Beranda.
- **Subflows:** —
- **Alternate/Exceptional Flows:**
  - 4a. Pelaku membatalkan: sistem tetap menampilkan halaman awal.
  - 5a. Penyimpanan perangkat tidak tersedia: sistem menjelaskan keterbatasan tersebut dan menyarankan penggunaan akun.

### UC2 — Mendaftar Akun

- **Use Case Name:** Mendaftar Akun
- **ID:** UC2
- **Importance Level:** High
- **Primary Actor:** Pelaku UMKM
- **Use Case Type:** Detail, Essential
- **Stakeholders and Interests:**
  - Pelaku UMKM: ingin membuat akun agar data tersimpan di server dan dapat diakses dari perangkat lain.
  - Sistem: perlu memvalidasi data pendaftaran sebelum akun dibuat oleh layanan autentikasi.
- **Brief Description:** Use case ini menjelaskan pembuatan akun dengan nama, email, dan kata sandi.
- **Trigger:** Pelaku memilih "Daftar" pada halaman awal atau halaman masuk.
- **Type:** External
- **Relationships:**
  - Association: Pelaku UMKM
  - Include: —
  - Extend: diperluas oleh UC5 bila ada data tamu di perangkat
  - Generalization: —
- **Normal Flow of Events:**
  1. Sistem menampilkan formulir nama, email, kata sandi, dan konfirmasi kata sandi.
  2. Pelaku mengisi formulir dan memilih "Daftar".
  3. Sistem memvalidasi kelengkapan dan format data.
  4. Sistem mendaftarkan akun melalui layanan autentikasi.
  5. Jika verifikasi email diperlukan, pelaku membuka tautan verifikasi yang dikirim ke email.
  6. Sistem menyiapkan sesi dan profil pengguna.
  7. Jika ada data tamu di perangkat, sistem menjalankan UC5.
  8. Sistem menampilkan Beranda dalam keadaan masuk.
- **Subflows:** —
- **Alternate/Exceptional Flows:**
  - 3a. Data tidak lengkap atau tidak valid: sistem menandai bagian yang perlu diperbaiki.
  - 4a. Email sudah terdaftar: demi keamanan, sistem menampilkan pesan yang sama seperti pendaftaran berhasil, yaitu meminta pelaku memeriksa email, tanpa mengungkap bahwa email sudah terdaftar. Akun baru tidak dibuat. Bila pendaftaran gagal karena gangguan, sistem menampilkan pesan agar pelaku mencoba lagi.

### UC3 — Masuk ke Akun

- **Use Case Name:** Masuk ke Akun
- **ID:** UC3
- **Importance Level:** High
- **Primary Actor:** Pelaku UMKM
- **Use Case Type:** Detail, Essential
- **Stakeholders and Interests:**
  - Pelaku UMKM: ingin mengakses pelanggan, alamat, pengaturan, dan riwayat di akunnya.
  - Sistem: perlu memverifikasi identitas sebelum memberi akses ke data akun.
- **Brief Description:** Use case ini menjelaskan proses masuk dengan email dan kata sandi atau dengan akun Google.
- **Trigger:** Pelaku memilih "Masuk".
- **Type:** External
- **Relationships:**
  - Association: Pelaku UMKM
  - Include: —
  - Extend: diperluas oleh UC5 bila ada data tamu di perangkat
  - Generalization: —
- **Normal Flow of Events:**
  1. Sistem menampilkan formulir email dan kata sandi serta pilihan masuk dengan Google.
  2. Pelaku memasukkan email dan kata sandi lalu memilih "Masuk".
  3. Sistem memverifikasi kredensial melalui layanan autentikasi.
  4. Sistem menyiapkan sesi dan profil pengguna.
  5. Jika ada data tamu di perangkat, sistem menjalankan UC5.
  6. Sistem menampilkan Beranda.
- **Subflows:**
  - S-1 Masuk dengan Google: pada langkah 2 pelaku memilih Google, lalu menyelesaikan persetujuan di halaman Google. Alur berlanjut ke langkah 4.
- **Alternate/Exceptional Flows:**
  - 3a. Kredensial tidak sesuai: sistem menampilkan pesan untuk memeriksa kembali.
  - S-1a. Otorisasi Google gagal atau dibatalkan: sistem menampilkan pesan kegagalan dan tetap di halaman masuk.
  - 2a. Pelaku memilih "Lupa kata sandi": sistem menjalankan UC4.

### UC4 — Memulihkan Kata Sandi

- **Use Case Name:** Memulihkan Kata Sandi
- **ID:** UC4
- **Importance Level:** Medium
- **Primary Actor:** Pelaku UMKM
- **Use Case Type:** Detail, Essential
- **Stakeholders and Interests:**
  - Pelaku UMKM: ingin mendapatkan kembali akses akun saat lupa kata sandi.
  - Sistem: perlu mengirim tautan pemulihan tanpa mengungkapkan apakah suatu email terdaftar.
- **Brief Description:** Use case ini menjelaskan permintaan tautan pemulihan melalui email dan penetapan kata sandi baru.
- **Trigger:** Pelaku memilih "Lupa kata sandi" pada halaman masuk.
- **Type:** External
- **Relationships:**
  - Association: Pelaku UMKM
  - Include: —
  - Extend: —
  - Generalization: —
- **Normal Flow of Events:**
  1. Sistem menampilkan formulir email.
  2. Pelaku memasukkan email dan mengirim permintaan.
  3. Sistem meneruskan permintaan ke layanan autentikasi dan menampilkan konfirmasi netral.
  4. Pelaku membuka tautan pemulihan dari email.
  5. Sistem memeriksa keabsahan tautan dan menampilkan formulir kata sandi baru.
  6. Pelaku mengisi kata sandi baru dan konfirmasinya.
  7. Sistem memvalidasi lalu menyimpan kata sandi baru.
  8. Sistem menampilkan konfirmasi keberhasilan.
- **Subflows:** —
- **Alternate/Exceptional Flows:**
  - 2a. Format email tidak valid: sistem meminta pelaku memperbaikinya.
  - 5a. Tautan kedaluwarsa atau tidak valid: sistem menjelaskannya dan menawarkan permintaan tautan baru (kembali ke langkah 1).
  - 7a. Kata sandi baru tidak memenuhi syarat atau konfirmasi tidak cocok: sistem menampilkan pesan perbaikan.

### UC5 — Menyalin Data Tamu ke Akun

- **Use Case Name:** Menyalin Data Tamu ke Akun
- **ID:** UC5
- **Importance Level:** Medium
- **Primary Actor:** Pelaku UMKM
- **Use Case Type:** Detail, Essential
- **Stakeholders and Interests:**
  - Pelaku UMKM: ingin data yang dibuat sebagai tamu tersedia di akunnya.
  - Sistem: perlu menyalin data tanpa duplikasi dan tanpa menimpa pengaturan akun yang sudah ada.
- **Brief Description:** Use case ini menjelaskan penyalinan pelanggan, alamat tersimpan, riwayat, dan pengaturan kendaraan dari perangkat ke akun setelah pelaku mendaftar atau masuk.
- **Trigger:** Sistem mendeteksi data tamu di perangkat setelah UC2 atau UC3 berhasil, atau pelaku memilih menu Impor Data Tamu di halaman Akun.
- **Type:** External
- **Relationships:**
  - Association: Pelaku UMKM
  - Include: —
  - Extend: memperluas UC2 dan UC3 bila ada data tamu
  - Generalization: —
- **Normal Flow of Events:**
  1. Sistem menawarkan penyalinan data tamu ke akun.
  2. Pelaku menyetujui penawaran.
  3. Sistem menyalin pelanggan, alamat tersimpan, dan riwayat sebagai data akun dengan identitas baru.
  4. Sistem menyalin pengaturan kendaraan hanya jika akun belum memilikinya.
  5. Sistem mencatat penyalinan dalam Catatan Impor Tamu.
  6. Sistem menampilkan konfirmasi keberhasilan.
- **Subflows:** —
- **Alternate/Exceptional Flows:**
  - 2a. Pelaku menolak: data tamu tetap terpisah dan tidak ada data yang disalin. Sistem mencatat penolakan sehingga penawaran otomatis tidak diulang selama data tamu belum berubah. Pelaku tetap dapat menyalin melalui menu Impor Data Tamu di halaman Akun.
  - 3a. Data yang sama sudah pernah disalin: sistem tidak mengulang penyalinan.
  - 3b. Data tamu sudah pernah disalin ke akun ini lalu berubah: sistem tidak menawarkan penyalinan ulang. Halaman Akun menampilkan informasi bahwa data tamu sudah disalin beserta tanggalnya, dan perubahan setelah itu tidak ikut disalin.
  - 3c. Penyalinan gagal: tidak ada data yang tersalin sebagian. Sistem menampilkan pesan dan data tamu tetap di perangkat.
- **Catatan:** Draf rencana yang sedang aktif tidak ikut disalin. Data tamu tetap ada di perangkat setelah penyalinan.

### UC6 — Keluar dari Akun

- **Use Case Name:** Keluar dari Akun
- **ID:** UC6
- **Importance Level:** Medium
- **Primary Actor:** Pelaku UMKM
- **Use Case Type:** Detail, Essential
- **Stakeholders and Interests:**
  - Pelaku UMKM: ingin mengakhiri penggunaan aplikasi di perangkat dengan aman.
  - Sistem: perlu mengakhiri sesi akun atau membersihkan data tamu dari perangkat.
- **Brief Description:** Use case ini menjelaskan proses keluar, baik dari sesi akun maupun dari mode tamu.
- **Trigger:** Pelaku memilih "Keluar" pada halaman Profil.
- **Type:** External
- **Relationships:**
  - Association: Pelaku UMKM
  - Include: —
  - Extend: —
  - Generalization: —
- **Normal Flow of Events:**
  1. Sistem meminta konfirmasi keluar.
  2. Pelaku mengonfirmasi.
  3. Pada mode akun, sistem mengakhiri sesi. Pada mode tamu, sistem menghapus data tamu dari perangkat.
  4. Sistem menampilkan halaman awal.
- **Subflows:** —
- **Alternate/Exceptional Flows:**
  - 2a. Pelaku membatalkan: sistem tetap menampilkan Profil.
  - 3a. Layanan autentikasi tidak dapat dihubungi karena gangguan jaringan: sistem tetap mengakhiri sesi di perangkat dan menampilkan halaman awal.
  - 3b. Sesi di perangkat gagal diakhiri: sistem menampilkan pesan dan menawarkan coba lagi. Sesi tetap aktif.

### UC7 — Melihat Daftar Pelanggan

- **Use Case Name:** Melihat Daftar Pelanggan
- **ID:** UC7
- **Importance Level:** Medium
- **Primary Actor:** Pelaku UMKM
- **Use Case Type:** Detail, Essential
- **Stakeholders and Interests:**
  - Pelaku UMKM: ingin meninjau pelanggan yang sudah tercatat.
  - Sistem: perlu menampilkan data dari penyimpanan sesuai mode tamu atau akun.
- **Brief Description:** Use case ini menjelaskan peninjauan daftar pelanggan sebagai titik masuk untuk mencari, menambah, mengubah, menghapus, dan melihat detail pelanggan.
- **Trigger:** Pelaku membuka menu Pelanggan.
- **Type:** External
- **Relationships:**
  - Association: Pelaku UMKM
  - Include: —
  - Extend: —
  - Generalization: —
- **Normal Flow of Events:**
  1. Sistem memuat data pelanggan.
  2. Sistem menampilkan daftar pelanggan berisi nama dan alamat.
  3. Sistem menyediakan kolom pencarian dan tombol tambah pelanggan.
- **Subflows:**
  - S-1: pelaku mencari pelanggan (UC12).
  - S-2: pelaku memilih pelanggan untuk melihat detail (UC11).
  - S-3: pelaku memilih tambah pelanggan (UC8).
- **Alternate/Exceptional Flows:**
  - 2a. Belum ada pelanggan: sistem menampilkan ajakan menambah pelanggan.
  - 1a. Data akun gagal dimuat: sistem menampilkan pesan dan tombol coba lagi.

### UC8 — Menambah Pelanggan

- **Use Case Name:** Menambah Pelanggan
- **ID:** UC8
- **Importance Level:** Medium
- **Primary Actor:** Pelaku UMKM
- **Use Case Type:** Detail, Essential
- **Stakeholders and Interests:**
  - Pelaku UMKM: ingin mencatat pelanggan baru dengan lokasi yang akurat tanpa mengetik alamat dari nol.
  - Sistem: membutuhkan koordinat pelanggan yang valid untuk perhitungan rute.
- **Brief Description:** Use case ini menjelaskan pencatatan pelanggan baru. Lokasi dipilih terlebih dahulu di peta, lalu alamat perkiraan mengisi formulir secara otomatis.
- **Trigger:** Pelaku memilih tambah pelanggan pada Daftar Pelanggan (UC7) atau pada Pemilihan Pelanggan (UC24).
- **Type:** External
- **Relationships:**
  - Association: Pelaku UMKM
  - Include: UC17 Menentukan Lokasi di Peta
  - Extend: —
  - Generalization: —
- **Normal Flow of Events:**
  1. Sistem menjalankan UC17 untuk menentukan lokasi pelanggan.
  2. Sistem menampilkan formulir dengan alamat dan pratinjau lokasi terisi.
  3. Pelaku mengisi nama, memeriksa alamat, serta mengisi telepon dan catatan bila perlu.
  4. Pelaku memilih "Simpan".
  5. Sistem memvalidasi nama, alamat, dan koordinat.
  6. Sistem menyimpan pelanggan dan menampilkan daftar terbaru.
- **Subflows:**
  - S-1: bila dipanggil dari UC24, pelanggan baru langsung terpilih pada draf rencana.
- **Alternate/Exceptional Flows:**
  - 1a. Pelaku membatalkan pemilihan lokasi: proses tambah dibatalkan tanpa menyimpan.
  - 2a. Alamat tidak terdeteksi dari koordinat: kolom alamat dibiarkan kosong untuk diisi manual.
  - 4a. Pelaku membatalkan formulir: tidak ada data yang disimpan.
  - 5a. Data wajib belum lengkap: sistem menampilkan pesan perbaikan.

### UC9 — Mengubah Data Pelanggan

- **Use Case Name:** Mengubah Data Pelanggan
- **ID:** UC9
- **Importance Level:** Medium
- **Primary Actor:** Pelaku UMKM
- **Use Case Type:** Detail, Essential
- **Stakeholders and Interests:**
  - Pelaku UMKM: ingin memperbarui informasi atau lokasi pelanggan yang berubah.
  - Sistem: perlu menjaga data lokasi tetap benar untuk rencana berikutnya.
- **Brief Description:** Use case ini menjelaskan perubahan data pelanggan. Lokasi hanya diubah bila pelaku memilih peta.
- **Trigger:** Pelaku memilih ubah pada Detail Pelanggan (UC11).
- **Type:** External
- **Relationships:**
  - Association: Pelaku UMKM
  - Include: —
  - Extend: diperluas oleh UC17 bila pelaku mengubah lokasi
  - Generalization: —
- **Normal Flow of Events:**
  1. Sistem menampilkan formulir berisi data pelanggan saat ini dan pratinjau lokasi.
  2. Pelaku mengubah nama, alamat, telepon, atau catatan.
  3. Pelaku memilih "Simpan".
  4. Sistem memvalidasi lalu menyimpan perubahan.
  5. Sistem menampilkan detail pelanggan terbaru.
- **Subflows:**
  - S-1 Mengubah lokasi: pada langkah 2 pelaku memilih ubah lokasi. Sistem menjalankan UC17 dan memperbarui pratinjau serta alamat.
- **Alternate/Exceptional Flows:**
  - 3a. Pelaku membatalkan: data pelanggan tidak berubah.
  - 4a. Data wajib belum lengkap: sistem menampilkan pesan perbaikan.

### UC10 — Menghapus Pelanggan

- **Use Case Name:** Menghapus Pelanggan
- **ID:** UC10
- **Importance Level:** Medium
- **Primary Actor:** Pelaku UMKM
- **Use Case Type:** Detail, Essential
- **Stakeholders and Interests:**
  - Pelaku UMKM: ingin menghapus pelanggan yang tidak lagi dilayani.
  - Sistem: perlu menjaga isi riwayat tetap utuh walaupun data pelanggan dihapus.
- **Brief Description:** Use case ini menjelaskan penghapusan data pelanggan setelah konfirmasi. Salinan data pelanggan pada riwayat tidak ikut terhapus.
- **Trigger:** Pelaku memilih hapus pada Detail Pelanggan (UC11).
- **Type:** External
- **Relationships:**
  - Association: Pelaku UMKM
  - Include: —
  - Extend: —
  - Generalization: —
- **Normal Flow of Events:**
  1. Sistem meminta konfirmasi penghapusan.
  2. Pelaku mengonfirmasi.
  3. Sistem menghapus data pelanggan.
  4. Sistem menampilkan daftar pelanggan terbaru.
- **Subflows:** —
- **Alternate/Exceptional Flows:**
  - 2a. Pelaku membatalkan: data tidak berubah.
  - 3a. Mode tamu dan pelanggan masih terpilih pada draf aktif: sistem menolak penghapusan dan menjelaskan alasannya.
  - 3b. Penghapusan gagal: sistem menampilkan pesan dan data tetap ada.

### UC11 — Melihat Detail Pelanggan

- **Use Case Name:** Melihat Detail Pelanggan
- **ID:** UC11
- **Importance Level:** Medium
- **Primary Actor:** Pelaku UMKM
- **Use Case Type:** Detail, Essential
- **Stakeholders and Interests:**
  - Pelaku UMKM: ingin memastikan data dan lokasi pelanggan sudah benar.
  - Sistem: perlu menampilkan data lengkap beserta titik lokasinya.
- **Brief Description:** Use case ini menjelaskan peninjauan data lengkap satu pelanggan beserta pratinjau peta. Halaman ini juga menjadi titik masuk untuk mengubah atau menghapus pelanggan.
- **Trigger:** Pelaku memilih salah satu pelanggan pada daftar (UC7).
- **Type:** External
- **Relationships:**
  - Association: Pelaku UMKM
  - Include: —
  - Extend: —
  - Generalization: —
- **Normal Flow of Events:**
  1. Sistem memuat data pelanggan terpilih.
  2. Sistem menampilkan nama, alamat, telepon, catatan, dan pratinjau lokasi.
  3. Sistem menyediakan tombol ubah dan hapus.
- **Subflows:**
  - S-1: pelaku memilih ubah (UC9).
  - S-2: pelaku memilih hapus (UC10).
- **Alternate/Exceptional Flows:**
  - 1a. Pelanggan tidak ditemukan: sistem menampilkan pesan dan kembali ke daftar.

### UC12 — Mencari Pelanggan

- **Use Case Name:** Mencari Pelanggan
- **ID:** UC12
- **Importance Level:** Low
- **Primary Actor:** Pelaku UMKM
- **Use Case Type:** Detail, Essential
- **Stakeholders and Interests:**
  - Pelaku UMKM: ingin menemukan pelanggan dengan cepat dari daftar yang panjang.
  - Sistem: perlu menyaring daftar secara langsung saat kata kunci diketik.
- **Brief Description:** Use case ini menjelaskan penyaringan pelanggan berdasarkan nama atau alamat.
- **Trigger:** Pelaku mengetik kata kunci pada kolom pencarian di Daftar Pelanggan (UC7) atau Pemilihan Pelanggan (UC24).
- **Type:** External
- **Relationships:**
  - Association: Pelaku UMKM
  - Include: —
  - Extend: —
  - Generalization: —
- **Normal Flow of Events:**
  1. Pelaku mengetik kata kunci.
  2. Sistem menyaring pelanggan yang nama atau alamatnya cocok.
  3. Sistem menampilkan hasil saringan.
- **Subflows:** —
- **Alternate/Exceptional Flows:**
  - 2a. Tidak ada hasil: sistem menampilkan informasi pelanggan tidak ditemukan.
  - 1a. Kata kunci dikosongkan: sistem menampilkan kembali seluruh daftar.

### UC13 — Melihat Daftar Alamat Tersimpan

- **Use Case Name:** Melihat Daftar Alamat Tersimpan
- **ID:** UC13
- **Importance Level:** Medium
- **Primary Actor:** Pelaku UMKM
- **Use Case Type:** Detail, Essential
- **Stakeholders and Interests:**
  - Pelaku UMKM: ingin meninjau alamat yang sering dipakai, seperti rumah, toko, atau gudang.
  - Sistem: perlu menyediakan alamat yang dapat dipakai sebagai titik awal atau titik akhir.
- **Brief Description:** Use case ini menjelaskan peninjauan daftar alamat tersimpan sebagai titik masuk untuk mencari, menambah, mengubah, dan menghapus alamat.
- **Trigger:** Pelaku membuka menu Alamat Tersimpan dari Profil.
- **Type:** External
- **Relationships:**
  - Association: Pelaku UMKM
  - Include: —
  - Extend: —
  - Generalization: —
- **Normal Flow of Events:**
  1. Sistem memuat alamat tersimpan.
  2. Sistem menampilkan daftar berisi label dan alamat.
  3. Sistem menyediakan kolom pencarian dan tombol tambah alamat.
- **Subflows:**
  - S-1: pelaku memilih tambah alamat (UC14).
  - S-2: pelaku membuka detail alamat lalu memilih ubah (UC15) atau hapus (UC16).
  - S-3 Mencari alamat: pelaku mengetik kata kunci. Sistem langsung menyaring daftar berdasarkan label, kategori, atau alamat.
- **Alternate/Exceptional Flows:**
  - 1a. Data akun gagal dimuat: sistem menampilkan pesan dan tombol coba lagi.
  - 2a. Belum ada alamat: sistem menampilkan ajakan menambah alamat.
  - S-3a. Tidak ada alamat yang cocok: sistem menampilkan informasi alamat tidak ditemukan.
  - S-3b. Kata kunci dikosongkan: sistem menampilkan kembali seluruh daftar.

### UC14 — Menambah Alamat Tersimpan

- **Use Case Name:** Menambah Alamat Tersimpan
- **ID:** UC14
- **Importance Level:** Medium
- **Primary Actor:** Pelaku UMKM
- **Use Case Type:** Detail, Essential
- **Stakeholders and Interests:**
  - Pelaku UMKM: ingin menyimpan lokasi yang sering dipakai sebagai titik awal atau akhir.
  - Sistem: membutuhkan koordinat alamat yang valid.
- **Brief Description:** Use case ini menjelaskan penambahan alamat tersimpan. Lokasi dipilih di peta, lalu pelaku melengkapi label dan kategori.
- **Trigger:** Pelaku memilih tambah alamat pada Daftar Alamat (UC13) atau saat memilih alamat untuk titik awal/akhir.
- **Type:** External
- **Relationships:**
  - Association: Pelaku UMKM
  - Include: UC17 Menentukan Lokasi di Peta
  - Extend: —
  - Generalization: —
- **Normal Flow of Events:**
  1. Sistem menjalankan UC17 untuk menentukan lokasi.
  2. Sistem menampilkan formulir dengan alamat dan pratinjau lokasi terisi.
  3. Pelaku mengisi label, memilih kategori (opsional), dan memeriksa alamat.
  4. Pelaku memilih "Simpan".
  5. Sistem memvalidasi label, alamat, dan koordinat.
  6. Sistem menyimpan alamat dan menampilkan daftar terbaru.
- **Subflows:** —
- **Alternate/Exceptional Flows:**
  - 1a. Pelaku membatalkan pemilihan lokasi: tidak ada alamat baru.
  - 4a. Pelaku membatalkan formulir: tidak ada data yang disimpan.
  - 5a. Data wajib belum lengkap: sistem menampilkan pesan perbaikan.

### UC15 — Mengubah Alamat Tersimpan

- **Use Case Name:** Mengubah Alamat Tersimpan
- **ID:** UC15
- **Importance Level:** Medium
- **Primary Actor:** Pelaku UMKM
- **Use Case Type:** Detail, Essential
- **Stakeholders and Interests:**
  - Pelaku UMKM: ingin memperbarui label, kategori, alamat, atau lokasi.
  - Sistem: perlu menjaga lokasi tetap akurat untuk rencana berikutnya.
- **Brief Description:** Use case ini menjelaskan perubahan alamat tersimpan. Lokasi hanya diubah bila pelaku memilih peta.
- **Trigger:** Pelaku memilih ubah pada detail alamat.
- **Type:** External
- **Relationships:**
  - Association: Pelaku UMKM
  - Include: —
  - Extend: diperluas oleh UC17 bila pelaku mengubah lokasi
  - Generalization: —
- **Normal Flow of Events:**
  1. Sistem menampilkan formulir terisi dan pratinjau lokasi.
  2. Pelaku mengubah label, kategori, atau alamat.
  3. Pelaku memilih "Simpan".
  4. Sistem memvalidasi lalu menyimpan perubahan.
  5. Sistem menampilkan daftar alamat terbaru.
- **Subflows:**
  - S-1 Mengubah lokasi: pada langkah 2 pelaku memilih ubah lokasi. Sistem menjalankan UC17 dan memperbarui pratinjau serta alamat.
- **Alternate/Exceptional Flows:**
  - 3a. Pelaku membatalkan: alamat tidak berubah.
  - 4a. Data wajib belum lengkap: sistem menampilkan pesan perbaikan.

### UC16 — Menghapus Alamat Tersimpan

- **Use Case Name:** Menghapus Alamat Tersimpan
- **ID:** UC16
- **Importance Level:** Low
- **Primary Actor:** Pelaku UMKM
- **Use Case Type:** Detail, Essential
- **Stakeholders and Interests:**
  - Pelaku UMKM: ingin merapikan daftar alamat.
  - Sistem: perlu menjaga titik awal/akhir pada riwayat tetap utuh.
- **Brief Description:** Use case ini menjelaskan penghapusan alamat tersimpan setelah konfirmasi. Titik yang sudah disalin ke rencana atau riwayat tidak berubah.
- **Trigger:** Pelaku memilih hapus pada detail alamat.
- **Type:** External
- **Relationships:**
  - Association: Pelaku UMKM
  - Include: —
  - Extend: —
  - Generalization: —
- **Normal Flow of Events:**
  1. Sistem meminta konfirmasi penghapusan.
  2. Pelaku mengonfirmasi.
  3. Sistem menghapus alamat.
  4. Sistem menampilkan daftar alamat terbaru.
- **Subflows:** —
- **Alternate/Exceptional Flows:**
  - 2a. Pelaku membatalkan: alamat tidak berubah.
  - 3a. Penghapusan gagal: sistem menampilkan pesan dan alamat tetap ada.

### UC17 — Menentukan Lokasi di Peta

- **Use Case Name:** Menentukan Lokasi di Peta
- **ID:** UC17
- **Importance Level:** High
- **Primary Actor:** Pelaku UMKM
- **Supporting Actor:** Layanan Peta
- **Use Case Type:** Detail, Essential
- **Stakeholders and Interests:**
  - Pelaku UMKM: ingin memilih titik yang tepat untuk pelanggan, alamat, titik awal, atau titik akhir.
  - Sistem: membutuhkan koordinat dan alamat perkiraan untuk proses yang memanggilnya.
- **Brief Description:** Use case ini menjelaskan pemilihan titik melalui peta interaktif, pencarian alamat, atau lokasi perangkat. Hasilnya dikembalikan ke use case pemanggil.
- **Trigger:** Use case pemanggil (UC8, UC9, UC14, UC15, UC22, UC25) membutuhkan lokasi dari peta.
- **Type:** External
- **Relationships:**
  - Association: Pelaku UMKM, Layanan Peta
  - Include: di-include oleh UC8 dan UC14
  - Extend: memperluas UC9, UC15, UC22, dan UC25 bila pelaku memilih peta
  - Generalization: —
- **Normal Flow of Events:**
  1. Sistem menampilkan peta dan kolom pencarian.
  2. Pelaku menggeser pin, mencari alamat, atau memakai lokasi perangkat.
  3. Sistem meminta alamat perkiraan untuk titik terpilih ke Layanan Peta.
  4. Sistem menampilkan pin dan alamat perkiraan.
  5. Pelaku mengonfirmasi lokasi.
  6. Sistem mengembalikan koordinat dan alamat ke use case pemanggil.
- **Subflows:**
  - S-1 Mencari alamat: pelaku mengetik nama tempat. Layanan Peta mengembalikan saran lokasi, lalu pelaku memilih salah satunya (kembali ke langkah 3).
- **Alternate/Exceptional Flows:**
  - 2a. Lokasi perangkat tidak tersedia atau izin ditolak: pelaku tetap dapat mencari atau menggeser pin.
  - 4a. Alamat tidak ditemukan: pin tetap dipakai dan alamat dapat diisi manual.
  - 5a. Pelaku membatalkan: tidak ada titik yang dikembalikan.

### UC18 — Mengatur Konsumsi BBM

- **Use Case Name:** Mengatur Konsumsi BBM (km/liter)
- **ID:** UC18
- **Importance Level:** Medium
- **Primary Actor:** Pelaku UMKM
- **Use Case Type:** Detail, Essential
- **Stakeholders and Interests:**
  - Pelaku UMKM: ingin estimasi BBM sesuai kendaraan yang dipakai.
  - Sistem: membutuhkan nilai konsumsi BBM sebagai pembagi jarak tempuh.
- **Brief Description:** Use case ini menjelaskan pengaturan konsumsi BBM kendaraan dalam km/liter, dengan pilihan cepat untuk jenis kendaraan umum.
- **Trigger:** Pelaku membuka Pengaturan Kendaraan dari Profil atau dari halaman Hasil Rute.
- **Type:** External
- **Relationships:**
  - Association: Pelaku UMKM
  - Include: —
  - Extend: —
  - Generalization: —
- **Normal Flow of Events:**
  1. Sistem menampilkan konsumsi BBM tersimpan atau nilai bawaan (45 km/liter).
  2. Sistem menampilkan pilihan cepat: Motor Matic (45), Motor Bebek (55), Mobil (12), dan Mobil Box (8) km/liter.
  3. Pelaku memilih pilihan cepat atau mengisi nilai manual, lalu memilih "Simpan Perubahan".
  4. Sistem memvalidasi bahwa konsumsi lebih dari 0.
  5. Sistem menyimpan pengaturan dan menampilkan konfirmasi.
- **Subflows:**
  - S-1: bila dibuka dari halaman hasil, sistem kembali ke halaman hasil dan menghitung ulang estimasi tampilan (lihat UC31).
- **Alternate/Exceptional Flows:**
  - 4a. Nilai tidak valid: sistem menampilkan pesan perbaikan.
  - 3a. Pelaku kembali tanpa menyimpan: pengaturan tidak berubah.

### UC19 — Mengatur Harga BBM per Liter

- **Use Case Name:** Mengatur Harga BBM per Liter
- **ID:** UC19
- **Importance Level:** Medium
- **Primary Actor:** Pelaku UMKM
- **Use Case Type:** Detail, Essential
- **Stakeholders and Interests:**
  - Pelaku UMKM: ingin estimasi biaya sesuai harga BBM terkini.
  - Sistem: membutuhkan harga BBM per liter sebagai pengali kebutuhan BBM.
- **Brief Description:** Use case ini menjelaskan pengaturan jenis dan harga BBM per liter.
- **Trigger:** Pelaku membuka Pengaturan Kendaraan dari Profil atau dari halaman Hasil Rute.
- **Type:** External
- **Relationships:**
  - Association: Pelaku UMKM
  - Include: —
  - Extend: —
  - Generalization: —
- **Normal Flow of Events:**
  1. Sistem menampilkan harga BBM tersimpan atau nilai bawaan (Pertalite, Rp10.000).
  2. Sistem menampilkan pilihan jenis BBM: Pertalite, Pertamax, Biosolar, dan Dexlite.
  3. Pelaku memilih jenis BBM atau mengisi harga manual, lalu memilih "Simpan Perubahan".
  4. Sistem memvalidasi bahwa harga tidak negatif.
  5. Sistem menyimpan pengaturan dan menampilkan konfirmasi.
- **Subflows:**
  - S-1: bila dibuka dari halaman hasil, sistem kembali ke halaman hasil dan menghitung ulang estimasi tampilan (lihat UC31).
- **Alternate/Exceptional Flows:**
  - 4a. Nilai tidak valid: sistem menampilkan pesan perbaikan.
  - 3a. Pelaku kembali tanpa menyimpan: pengaturan tidak berubah.

### UC20 — Melihat Profil

- **Use Case Name:** Melihat Profil
- **ID:** UC20
- **Importance Level:** Low
- **Primary Actor:** Pelaku UMKM
- **Use Case Type:** Detail, Essential
- **Stakeholders and Interests:**
  - Pelaku UMKM: ingin melihat informasi akun dan membuka menu terkait.
  - Sistem: perlu menyediakan navigasi ke pengaturan kendaraan, alamat tersimpan, dan keluar.
- **Brief Description:** Use case ini menjelaskan peninjauan profil serta akses ke menu Ubah Profil, Pengaturan Kendaraan, Alamat Tersimpan, Impor Data Tamu, dan Keluar.
- **Trigger:** Pelaku membuka menu Profil.
- **Type:** External
- **Relationships:**
  - Association: Pelaku UMKM
  - Include: —
  - Extend: —
  - Generalization: —
- **Normal Flow of Events:**
  1. Sistem memuat profil pengguna.
  2. Sistem menampilkan nama, email, dan inisial nama sebagai avatar.
  3. Sistem menampilkan menu Ubah Profil (UC21), Pengaturan Kendaraan (UC18–UC19), Alamat Tersimpan (UC13), dan Keluar (UC6). Menu Impor Data Tamu (UC5) ditampilkan bila masih ada data tamu di perangkat yang belum disalin ke akun. Bila data tamu sudah disalin ke akun ini, sistem menampilkan informasi tanggal penyalinan sebagai pengganti menu tersebut.
- **Subflows:** —
- **Alternate/Exceptional Flows:**
  - 2a. Mode tamu: sistem menampilkan profil tamu dan ajakan masuk. Menu yang memerlukan akun tidak ditampilkan.

### UC21 — Mengubah Profil

- **Use Case Name:** Mengubah Profil
- **ID:** UC21
- **Importance Level:** Low
- **Primary Actor:** Pelaku UMKM
- **Use Case Type:** Detail, Essential
- **Stakeholders and Interests:**
  - Pelaku UMKM: ingin memperbarui nama atau kata sandi.
  - Sistem: perlu memverifikasi kata sandi saat ini sebelum mengganti kata sandi.
- **Brief Description:** Use case ini menjelaskan perubahan nama lengkap dan, bila diinginkan, kata sandi. Email tidak dapat diubah.
- **Trigger:** Pelaku memilih Ubah Profil pada halaman Profil.
- **Type:** External
- **Relationships:**
  - Association: Pelaku UMKM
  - Include: —
  - Extend: —
  - Generalization: —
- **Normal Flow of Events:**
  1. Sistem menampilkan formulir berisi nama saat ini dan email yang tidak dapat diubah.
  2. Pelaku mengubah nama.
  3. Pelaku memilih "Simpan Perubahan".
  4. Sistem memvalidasi lalu menyimpan nama baru.
  5. Sistem menampilkan Profil terbaru.
- **Subflows:**
  - S-1 Mengganti kata sandi: pada langkah 2 pelaku juga mengisi kata sandi saat ini, kata sandi baru (minimal 8 karakter), dan konfirmasinya. Pada langkah 4 sistem memverifikasi kata sandi saat ini melalui layanan autentikasi sebelum menyimpan kata sandi baru.
- **Alternate/Exceptional Flows:**
  - 4a. Nama kosong, kata sandi baru tidak memenuhi syarat, atau konfirmasi tidak cocok: sistem menampilkan pesan perbaikan.
  - S-1a. Kata sandi saat ini salah: sistem menolak perubahan kata sandi.
  - 3a. Pelaku membatalkan: profil tidak berubah.

### UC22 — Menentukan Titik Awal Perjalanan

- **Use Case Name:** Menentukan Titik Awal Perjalanan
- **ID:** UC22
- **Importance Level:** High
- **Primary Actor:** Pelaku UMKM
- **Use Case Type:** Detail, Essential
- **Stakeholders and Interests:**
  - Pelaku UMKM: ingin menentukan titik keberangkatan dengan cepat.
  - Sistem: membutuhkan koordinat titik awal sebagai simpul awal optimasi.
- **Brief Description:** Use case ini menjelaskan langkah 1 alur rencana kunjungan, yaitu penetapan titik awal melalui GPS perangkat, alamat tersimpan, atau peta.
- **Trigger:** Pelaku memilih "Buat Rencana Kunjungan" atau "Lanjutkan Rencana" pada Beranda, atau membuka menu Rencana.
- **Type:** External
- **Relationships:**
  - Association: Pelaku UMKM
  - Include: —
  - Extend: diperluas oleh UC23 bila memilih alamat tersimpan dan oleh UC17 bila memilih peta
  - Generalization: —
- **Normal Flow of Events:**
  1. Sistem menyiapkan draf rencana baru atau melanjutkan draf aktif.
  2. Sistem menampilkan pilihan "Gunakan lokasi perangkat", alamat tersimpan, dan "Cari alamat di peta".
  3. Pelaku memilih menggunakan lokasi perangkat.
  4. Sistem meminta izin lokasi dan membaca koordinat perangkat.
  5. Sistem menetapkan titik awal pada draf dan menampilkan alamatnya.
  6. Pelaku memilih "Lanjut" ke pemilihan pelanggan (UC24).
- **Subflows:**
  - S-1: pada langkah 3 pelaku memilih alamat tersimpan (UC23), lalu kembali ke langkah 5.
  - S-2: pada langkah 3 pelaku memilih peta (UC17), lalu kembali ke langkah 5.
- **Alternate/Exceptional Flows:**
  - 1a. Ada draf aktif yang belum selesai: Beranda menampilkan langkah terakhir dan jumlah pelanggan terpilih. Bila pelaku memilih "Lanjutkan Rencana" atau membuka menu Rencana, sistem membuka langkah terakhir draf tersebut. Bila pelaku memilih "Buat Rencana Baru", sistem meminta konfirmasi lalu mengganti draf lama dengan draf baru.
  - 4a. Izin lokasi ditolak atau sinyal GPS tidak tersedia: sistem menampilkan pesan dan meminta pelaku memilih cara lain.

### UC23 — Memilih Alamat Tersimpan sebagai Titik Awal

- **Use Case Name:** Memilih Alamat Tersimpan sebagai Titik Awal
- **ID:** UC23
- **Importance Level:** Medium
- **Primary Actor:** Pelaku UMKM
- **Use Case Type:** Detail, Essential
- **Stakeholders and Interests:**
  - Pelaku UMKM: ingin memakai lokasi yang sering dipakai sebagai titik awal tanpa membuka peta.
  - Sistem: memperoleh koordinat yang sudah tervalidasi dari alamat tersimpan.
- **Brief Description:** Use case ini menjelaskan pemilihan titik awal dari alamat tersimpan, baik melalui pilihan cepat maupun daftar lengkap.
- **Trigger:** Pelaku memilih alamat tersimpan pada UC22.
- **Type:** External
- **Relationships:**
  - Association: —
  - Include: —
  - Extend: memperluas UC22
  - Generalization: —
- **Normal Flow of Events:**
  1. Sistem menampilkan daftar alamat tersimpan beserta kolom pencarian.
  2. Pelaku memilih salah satu alamat.
  3. Sistem menetapkan alamat tersebut sebagai titik awal pada draf.
- **Subflows:**
  - S-1 Pilih cepat: pelaku memilih alamat langsung dari daftar singkat pada halaman titik awal (langsung ke langkah 3).
  - S-2 Mencari alamat: pada langkah 1 pelaku mengetik kata kunci. Sistem menyaring daftar berdasarkan label atau alamat (kembali ke langkah 2).
- **Alternate/Exceptional Flows:**
  - 1a. Belum ada alamat tersimpan: pelaku dapat menambah alamat (UC14) atau memilih cara lain.
  - 2a. Pelaku membatalkan: titik awal tidak berubah.

### UC24 — Memilih Pelanggan untuk Rencana

- **Use Case Name:** Memilih Pelanggan untuk Rencana
- **ID:** UC24
- **Importance Level:** High
- **Primary Actor:** Pelaku UMKM
- **Use Case Type:** Detail, Essential
- **Stakeholders and Interests:**
  - Pelaku UMKM: ingin memilih pelanggan yang akan dikunjungi dengan cepat.
  - Sistem: membutuhkan daftar titik tujuan untuk optimasi (1–50 pelanggan).
- **Brief Description:** Use case ini menjelaskan langkah 2 alur rencana kunjungan, yaitu pemilihan pelanggan tujuan.
- **Trigger:** Pelaku melanjutkan dari UC22.
- **Type:** External
- **Relationships:**
  - Association: Pelaku UMKM
  - Include: —
  - Extend: —
  - Generalization: —
- **Normal Flow of Events:**
  1. Sistem menampilkan daftar pelanggan dengan kotak centang.
  2. Pelaku mencentang pelanggan yang akan dikunjungi.
  3. Sistem menampilkan jumlah pelanggan terpilih.
  4. Pelaku memilih "Lanjut".
  5. Sistem memvalidasi jumlah pelanggan terpilih, lalu menyimpan pilihan pada draf.
  6. Sistem melanjutkan ke penentuan titik akhir (UC25).
- **Subflows:**
  - S-1: pelaku mencari pelanggan (UC12).
  - S-2: pelaku menambah pelanggan baru (UC8). Pelanggan baru langsung terpilih.
- **Alternate/Exceptional Flows:**
  - 1a. Belum ada pelanggan: sistem menampilkan ajakan menambah pelanggan.
  - 5a. Belum ada pelanggan terpilih: sistem meminta pelaku memilih minimal satu pelanggan.
  - 2a. Jumlah terpilih mencapai 50: pelanggan lain tidak dapat dicentang.

### UC25 — Menentukan Titik Akhir

- **Use Case Name:** Menentukan Titik Akhir
- **ID:** UC25
- **Importance Level:** High
- **Primary Actor:** Pelaku UMKM
- **Use Case Type:** Detail, Essential
- **Stakeholders and Interests:**
  - Pelaku UMKM: ingin menentukan tujuan akhir setelah semua kunjungan selesai.
  - Sistem: membutuhkan koordinat titik akhir sebagai simpul akhir optimasi.
- **Brief Description:** Use case ini menjelaskan langkah 3 alur rencana kunjungan. Titik akhir dapat sama dengan titik awal atau lokasi lain.
- **Trigger:** Pelaku melanjutkan dari UC24.
- **Type:** External
- **Relationships:**
  - Association: Pelaku UMKM
  - Include: —
  - Extend: diperluas oleh UC17 bila memilih peta
  - Generalization: —
- **Normal Flow of Events:**
  1. Sistem menampilkan pilihan "Sama dengan titik awal" dan "Lokasi lain".
  2. Pelaku memilih "Sama dengan titik awal".
  3. Sistem menetapkan titik awal sebagai titik akhir pada draf.
  4. Pelaku memilih "Lanjut" ke peninjauan rencana (UC27).
- **Subflows:**
  - S-1 Lokasi lain: pada langkah 2 pelaku memilih lokasi perangkat, alamat tersimpan (dapat dicari berdasarkan label atau alamat), atau peta (UC17). Sistem menetapkan lokasi terpilih sebagai titik akhir (kembali ke langkah 4).
- **Alternate/Exceptional Flows:**
  - S-1a. Izin lokasi ditolak: sistem meminta pelaku memilih cara lain.

### UC26 — Mengubah Rencana Kunjungan

- **Use Case Name:** Mengubah Rencana Kunjungan
- **ID:** UC26
- **Importance Level:** Medium
- **Primary Actor:** Pelaku UMKM
- **Use Case Type:** Detail, Essential
- **Stakeholders and Interests:**
  - Pelaku UMKM: ingin memperbaiki rencana sebelum dioptimasi tanpa mengulang dari awal.
  - Sistem: perlu memperbarui draf yang sama, bukan membuat draf baru.
- **Brief Description:** Use case ini menjelaskan perubahan titik awal, daftar pelanggan, atau titik akhir saat pelaku meninjau rencana.
- **Trigger:** Pelaku memilih Ubah atau Tambah Pelanggan pada salah satu bagian ringkasan UC27.
- **Type:** External
- **Relationships:**
  - Association: —
  - Include: —
  - Extend: memperluas UC27
  - Generalization: —
- **Normal Flow of Events:**
  1. Pelaku memilih bagian yang ingin diubah: titik awal, daftar pelanggan, atau titik akhir.
  2. Sistem mencatat kondisi rencana saat itu, lalu menampilkan langkah yang sesuai (UC22, UC24, atau UC25) dalam mode ubah. Judul halaman menjadi "Ubah …", tombol utama menjadi "Simpan Perubahan", dan indikator langkah tidak dapat dipilih.
  3. Pelaku menentukan nilai baru, lalu memilih Simpan Perubahan.
  4. Sistem memvalidasi dan menyimpan perubahan pada draf yang sama. Draf tetap berada pada langkah konfirmasi.
  5. Sistem kembali menampilkan ringkasan terbaru (UC27) tanpa melewati langkah lain.
- **Subflows:** —
- **Alternate/Exceptional Flows:**
  - 3a. Pelaku memilih Kembali: bila belum ada perubahan, sistem langsung kembali ke ringkasan. Bila sudah ada perubahan, sistem meminta konfirmasi untuk membuang perubahan. Setelah dikonfirmasi, sistem memulihkan rencana seperti sebelum diubah dan kembali ke ringkasan. Pelaku juga dapat memilih untuk tetap mengubah.
  - 3b. Pelaku meninggalkan halaman tanpa menyimpan, misalnya melalui tombol kembali perangkat: saat ringkasan dibuka lagi, sistem memulihkan rencana seperti sebelum diubah.
  - 4a. Pilihan tidak valid: sistem menjelaskan bagian yang perlu diperbaiki.

### UC27 — Meninjau dan Mengonfirmasi Rencana

- **Use Case Name:** Meninjau dan Mengonfirmasi Rencana
- **ID:** UC27
- **Importance Level:** High
- **Primary Actor:** Pelaku UMKM
- **Use Case Type:** Detail, Essential
- **Stakeholders and Interests:**
  - Pelaku UMKM: ingin memastikan rencana sudah benar sebelum dioptimasi.
  - Sistem: perlu memastikan data rencana lengkap sebelum memanggil layanan jarak dan algoritma ACO.
- **Brief Description:** Use case ini menjelaskan langkah 4 alur rencana kunjungan, yaitu peninjauan ringkasan dan permintaan optimasi.
- **Trigger:** Pelaku melanjutkan dari UC25.
- **Type:** External
- **Relationships:**
  - Association: Pelaku UMKM
  - Include: UC28 Mengoptimalkan Rute
  - Extend: diperluas oleh UC26
  - Generalization: —
- **Normal Flow of Events:**
  1. Sistem menampilkan ringkasan titik awal, daftar pelanggan, dan titik akhir.
  2. Pelaku memeriksa ringkasan dan memilih "Optimasi Rute".
  3. Sistem memvalidasi kelengkapan rencana.
  4. Sistem menjalankan UC28.
- **Subflows:**
  - S-1: pada langkah 2 pelaku memilih ubah salah satu bagian (UC26), lalu kembali ke langkah 1.
- **Alternate/Exceptional Flows:**
  - 3a. Rencana belum lengkap: sistem menahan optimasi dan menunjukkan bagian yang belum diisi.

### UC28 — Mengoptimalkan Rute

- **Use Case Name:** Mengoptimalkan Rute
- **ID:** UC28
- **Importance Level:** High
- **Primary Actor:** Pelaku UMKM
- **Use Case Type:** Detail, Essential
- **Stakeholders and Interests:**
  - Pelaku UMKM: ingin memperoleh urutan kunjungan dengan jarak tempuh sependek mungkin.
  - Sistem: perlu menjalankan ACO berdasarkan jarak jalan nyata, bukan jarak garis lurus.
- **Brief Description:** Use case ini menjelaskan pencarian urutan kunjungan dengan algoritma Ant Colony Optimization. Titik awal tetap di awal, titik akhir tetap di akhir, dan setiap pelanggan dikunjungi tepat satu kali. Hasilnya adalah urutan terbaik yang ditemukan, bukan jaminan optimum global.
- **Trigger:** Pelaku memilih "Optimasi Rute" pada UC27.
- **Type:** External
- **Relationships:**
  - Association: —
  - Include: UC29 Memperoleh Data Jarak dan Durasi Jalan, di-include oleh UC27
  - Extend: —
  - Generalization: —
- **Normal Flow of Events:**
  1. Sistem menerima titik awal, pelanggan terpilih, titik akhir, dan pengaturan kendaraan.
  2. Sistem menjalankan UC29 untuk memperoleh matriks jarak dan durasi jalan.
  3. Sistem menjalankan ACO untuk mencari urutan kunjungan terbaik.
  4. Sistem menyusun lokasi kunjungan berurutan beserta jarak dan durasi tiap segmen.
  5. Sistem meminta garis rute untuk urutan tersebut ke Layanan Peta.
  6. Sistem menghitung estimasi total jarak, durasi, kebutuhan BBM, dan biaya.
  7. Sistem menyimpan hasil sebagai rencana kunjungan (riwayat di server untuk akun, riwayat di perangkat untuk tamu).
  8. Sistem menampilkan hasil (UC30).
- **Subflows:** —
- **Alternate/Exceptional Flows:**
  - 2a. Matriks gagal diperoleh atau ada titik yang tidak terhubung jalan: sistem menghentikan optimasi dan meminta pelaku memeriksa lokasi atau mencoba lagi.
  - 5a. Garis rute gagal diperoleh: sistem tidak menampilkan hasil dan meminta pelaku mencoba lagi.
  - 7a. Penyimpanan gagal: sistem menampilkan pesan kesalahan.

### UC29 — Memperoleh Data Jarak dan Durasi Jalan

- **Use Case Name:** Memperoleh Data Jarak dan Durasi Jalan
- **ID:** UC29
- **Importance Level:** High
- **Primary Actor:** Layanan Peta (aktor pendukung)
- **Use Case Type:** Detail, Essential
- **Stakeholders and Interests:**
  - Pelaku UMKM: mengharapkan rute dihitung dari jarak jalan yang sebenarnya.
  - Sistem: membutuhkan matriks jarak dan durasi antar semua titik sebagai masukan ACO.
- **Brief Description:** Use case ini menjelaskan permintaan matriks jarak dan durasi jalan antar semua titik rencana ke layanan OSRM.
- **Trigger:** UC28 membutuhkan data jarak sebelum menjalankan ACO.
- **Type:** External
- **Relationships:**
  - Association: Layanan Peta
  - Include: di-include oleh UC28
  - Extend: —
  - Generalization: —
- **Normal Flow of Events:**
  1. Sistem mengirim koordinat titik awal, pelanggan, dan titik akhir ke Layanan Peta.
  2. Layanan Peta mengembalikan matriks jarak dan durasi jalan.
  3. Sistem memeriksa bahwa semua pasangan titik terhubung jalan.
  4. Sistem meneruskan matriks ke UC28.
- **Subflows:** —
- **Alternate/Exceptional Flows:**
  - 2a. Layanan Peta tidak merespons: sistem menyampaikan kegagalan ke UC28.
  - 3a. Ada titik yang tidak terhubung jalan: sistem menyampaikan kegagalan ke UC28.

### UC30 — Melihat Hasil Rute Optimal

- **Use Case Name:** Melihat Hasil Rute Optimal
- **ID:** UC30
- **Importance Level:** High
- **Primary Actor:** Pelaku UMKM
- **Use Case Type:** Detail, Essential
- **Stakeholders and Interests:**
  - Pelaku UMKM: ingin memahami urutan kunjungan dan jalur di peta agar siap berangkat.
  - Sistem: perlu menyajikan hasil ACO dalam bentuk peta dan daftar yang mudah dibaca.
- **Brief Description:** Use case ini menjelaskan langkah 5 alur rencana kunjungan, yaitu tampilan peta rute, daftar urutan kunjungan, dan ringkasan estimasi.
- **Trigger:** UC28 selesai dengan berhasil.
- **Type:** External
- **Relationships:**
  - Association: Pelaku UMKM
  - Include: UC31 Menampilkan Estimasi
  - Extend: diperluas oleh UC32
  - Generalization: —
- **Normal Flow of Events:**
  1. Sistem menampilkan peta dengan garis rute dan penanda bernomor.
  2. Sistem menampilkan daftar urutan kunjungan beserta jarak tiap segmen.
  3. Sistem menjalankan UC31 untuk menampilkan ringkasan estimasi.
  4. Sistem menyediakan tombol navigasi (UC32) dan pengaturan kendaraan.
- **Subflows:**
  - S-1: pelaku membuka navigasi eksternal (UC32).
  - S-2: pelaku mengubah pengaturan kendaraan (UC18/UC19), lalu kembali ke hasil dengan estimasi tampilan terbaru.
- **Alternate/Exceptional Flows:**
  - 1a. Peta gagal dimuat: daftar urutan dan estimasi tetap ditampilkan.

### UC31 — Menampilkan Estimasi (BBM, Biaya, Waktu)

- **Use Case Name:** Menampilkan Estimasi (BBM, Biaya, Waktu)
- **ID:** UC31
- **Importance Level:** High
- **Primary Actor:** Pelaku UMKM
- **Use Case Type:** Detail, Essential
- **Stakeholders and Interests:**
  - Pelaku UMKM: ingin memperkirakan jarak, waktu tempuh, kebutuhan BBM, dan biaya perjalanan.
  - Sistem: perlu menghitung estimasi secara konsisten dari hasil rute dan pengaturan kendaraan.
- **Brief Description:** Use case ini menjelaskan perhitungan dan penampilan estimasi perjalanan. Kebutuhan BBM = total jarak ÷ konsumsi, sedangkan biaya = kebutuhan BBM × harga per liter.
- **Trigger:** UC30 menampilkan hasil, atau pelaku membuka detail riwayat (UC34).
- **Type:** External
- **Relationships:**
  - Association: —
  - Include: di-include oleh UC30 dan UC34
  - Extend: —
  - Generalization: —
- **Normal Flow of Events:**
  1. Sistem mengambil total jarak dan durasi dari hasil rute.
  2. Sistem mengambil konsumsi dan harga BBM dari pengaturan kendaraan.
  3. Sistem menghitung kebutuhan BBM dan biaya.
  4. Sistem menampilkan total jarak, durasi, kebutuhan BBM, dan biaya.
- **Subflows:**
  - S-1: pada detail riwayat, estimasi memakai salinan pengaturan saat optimasi, dan sistem juga menampilkan perkiraan waktu tiba per lokasi dari waktu pembuatan ditambah akumulasi durasi segmen.
  - S-2: bila pengaturan kendaraan diubah dari halaman hasil, sistem menghitung ulang estimasi tampilan tanpa menjalankan ulang ACO. Riwayat tersimpan tidak berubah.
- **Alternate/Exceptional Flows:**
  - 2a. Pengaturan belum pernah diisi: sistem memakai nilai bawaan (45 km/liter dan Rp10.000/liter).

### UC32 — Membuka Rute di Navigasi Eksternal

- **Use Case Name:** Membuka Rute di Navigasi Eksternal
- **ID:** UC32
- **Importance Level:** Medium
- **Primary Actor:** Pelaku UMKM
- **Use Case Type:** Detail, Essential
- **Stakeholders and Interests:**
  - Pelaku UMKM: ingin mendapatkan panduan arah di jalan menggunakan Google Maps.
  - Sistem: perlu menyerahkan urutan lokasi kunjungan ke Google Maps tanpa ada tujuan yang terlewat.
- **Brief Description:** Use case ini menjelaskan penyerahan hasil rute ke Google Maps, baik untuk navigasi ke satu tujuan (UC32a) maupun penyalinan tautan rute bertahap (UC32b).
- **Trigger:** Pelaku memilih tombol navigasi pada halaman hasil (UC30) atau detail riwayat (UC34).
- **Type:** External
- **Relationships:**
  - Association: —
  - Include: —
  - Extend: memperluas UC30 dan UC34, serta diperluas oleh UC32a dan UC32b
  - Generalization: —
- **Normal Flow of Events:**
  1. Sistem menampilkan panel navigasi berisi urutan lokasi kunjungan.
  2. Pelaku memilih navigasi satu tujuan (UC32a) atau salin tautan rute (UC32b).
- **Subflows:** —
- **Alternate/Exceptional Flows:**
  - 2a. Pelaku menutup panel: tidak ada navigasi atau tautan yang dibuka.
- **Catatan:** Google Maps dapat memilih jalan yang berbeda dari garis rute hasil optimasi.

### UC32a — Menavigasi Satu Tujuan

- **Use Case Name:** Menavigasi Satu Tujuan
- **ID:** UC32a
- **Importance Level:** Low
- **Primary Actor:** Pelaku UMKM
- **Use Case Type:** Detail, Essential
- **Stakeholders and Interests:**
  - Pelaku UMKM: ingin dipandu dari posisinya saat ini ke lokasi kunjungan berikutnya.
- **Brief Description:** Use case ini menjelaskan pembukaan navigasi Google Maps dari lokasi saat ini ke satu lokasi kunjungan.
- **Trigger:** Pelaku memilih satu lokasi kunjungan pada panel navigasi.
- **Type:** External
- **Relationships:**
  - Association: —
  - Include: —
  - Extend: memperluas UC32
  - Generalization: —
- **Normal Flow of Events:**
  1. Pelaku memilih lokasi kunjungan tujuan.
  2. Sistem menampilkan moda perjalanan (Motor atau Mobil) yang sudah dipilih pada rencana ini. Jika belum ada, pelaku memilih salah satu moda.
  3. Sistem menyimpan moda tersebut untuk rencana ini.
  4. Sistem membuat tautan navigasi Google Maps ke koordinat tujuan dengan moda tersebut.
  5. Sistem membuka Google Maps.
  6. Setelah tiba, pelaku dapat memilih lokasi berikutnya (kembali ke langkah 1) tanpa memilih moda lagi.
- **Subflows:** —
- **Alternate/Exceptional Flows:**
  - 1a. Pelaku membatalkan: tetap di halaman hasil atau detail riwayat.
  - 2a. Pelaku mengganti moda: sistem menyimpan moda baru untuk rencana ini, lalu melanjutkan ke langkah 4.
- **Catatan:** Pilihan moda dan tombol navigasi hanya tersedia pada perangkat sentuh. Moda disimpan di penyimpanan sesi peramban, sehingga tetap ada saat halaman dimuat ulang, tidak terbawa ke rencana lain, dan hilang saat tab ditutup.

### UC32b — Menyalin Tautan Rute Bertahap

- **Use Case Name:** Menyalin Tautan Rute Bertahap
- **ID:** UC32b
- **Importance Level:** Low
- **Primary Actor:** Pelaku UMKM
- **Use Case Type:** Detail, Essential
- **Stakeholders and Interests:**
  - Pelaku UMKM: ingin menyimpan atau membagikan seluruh rute ke aplikasi lain.
- **Brief Description:** Use case ini menjelaskan penyalinan tautan Google Maps yang memuat semua lokasi kunjungan secara berurutan. Rute dibagi menjadi beberapa bagian dengan maksimal 10 titik per bagian.
- **Trigger:** Pelaku memilih "Salin tautan rute" pada panel navigasi.
- **Type:** External
- **Relationships:**
  - Association: —
  - Include: —
  - Extend: memperluas UC32
  - Generalization: —
- **Normal Flow of Events:**
  1. Sistem membagi urutan lokasi kunjungan menjadi bagian-bagian berisi maksimal 10 titik.
  2. Sistem membuat tautan Google Maps untuk setiap bagian.
  3. Sistem menyalin tautan ke papan klip.
  4. Sistem menampilkan konfirmasi tautan telah disalin.
- **Subflows:** —
- **Alternate/Exceptional Flows:**
  - 3a. Penyalinan ke papan klip gagal: sistem tidak menampilkan konfirmasi. Tombol salin tetap tersedia.

### UC33 — Melihat Riwayat

- **Use Case Name:** Melihat Riwayat
- **ID:** UC33
- **Importance Level:** Medium
- **Primary Actor:** Pelaku UMKM
- **Use Case Type:** Detail, Essential
- **Stakeholders and Interests:**
  - Pelaku UMKM: ingin meninjau rencana kunjungan yang pernah dibuat.
  - Sistem: perlu menyajikan rencana tersimpan secara kronologis.
- **Brief Description:** Use case ini menjelaskan peninjauan daftar rencana kunjungan hasil optimasi yang dikelompokkan per tanggal.
- **Trigger:** Pelaku membuka menu Riwayat.
- **Type:** External
- **Relationships:**
  - Association: Pelaku UMKM
  - Include: —
  - Extend: —
  - Generalization: —
- **Normal Flow of Events:**
  1. Sistem memuat rencana kunjungan tersimpan.
  2. Sistem menampilkan daftar per tanggal berisi jumlah pelanggan, total jarak, dan durasi.
- **Subflows:**
  - S-1: pelaku mencari riwayat berdasarkan kata kunci.
  - S-2: pelaku membuka detail riwayat (UC34).
  - S-3: pelaku menghapus satu atau beberapa riwayat (UC35).
- **Alternate/Exceptional Flows:**
  - 2a. Belum ada riwayat: sistem menampilkan ajakan membuat rencana.
  - 1a. Data akun gagal dimuat: sistem menampilkan pesan dan tombol coba lagi.

### UC34 — Melihat Detail Riwayat

- **Use Case Name:** Melihat Detail Riwayat
- **ID:** UC34
- **Importance Level:** Medium
- **Primary Actor:** Pelaku UMKM
- **Use Case Type:** Detail, Essential
- **Stakeholders and Interests:**
  - Pelaku UMKM: ingin melihat kembali rincian rencana yang pernah dibuat.
  - Sistem: perlu menampilkan rencana sesuai keadaan saat dibuat, walaupun data pelanggan atau pengaturan sudah berubah.
- **Brief Description:** Use case ini menjelaskan peninjauan satu rencana tersimpan: titik awal, urutan pelanggan, titik akhir, peta, dan estimasi.
- **Trigger:** Pelaku memilih salah satu riwayat pada UC33.
- **Type:** External
- **Relationships:**
  - Association: Pelaku UMKM
  - Include: UC31 Menampilkan Estimasi
  - Extend: diperluas oleh UC32
  - Generalization: —
- **Normal Flow of Events:**
  1. Sistem memuat rencana kunjungan terpilih beserta lokasi kunjungannya.
  2. Sistem menampilkan peta dan urutan lokasi, lalu menjalankan UC31 untuk menampilkan estimasi tersimpan.
  3. Sistem menampilkan perkiraan waktu tiba per lokasi, dihitung dari waktu pembuatan ditambah akumulasi durasi segmen. Nilai ini bukan jadwal tersimpan.
- **Subflows:**
  - S-1: pelaku membuka navigasi eksternal (UC32).
  - S-2: pelaku menghapus riwayat ini (UC35).
- **Alternate/Exceptional Flows:**
  - 1a. Riwayat tidak ditemukan: sistem menampilkan pesan dan kembali ke daftar.
  - 2a. Data pelanggan asal sudah dihapus: lokasi tetap ditampilkan dari salinan data.

### UC35 — Menghapus Riwayat

- **Use Case Name:** Menghapus Riwayat
- **ID:** UC35
- **Importance Level:** Low
- **Primary Actor:** Pelaku UMKM
- **Use Case Type:** Detail, Essential
- **Stakeholders and Interests:**
  - Pelaku UMKM: ingin merapikan daftar riwayat.
  - Sistem: perlu mencegah penghapusan tidak sengaja dan tidak mengubah data pelanggan.
- **Brief Description:** Use case ini menjelaskan penghapusan permanen satu atau beberapa rencana tersimpan beserta lokasi kunjungannya.
- **Trigger:** Pelaku memilih hapus pada daftar riwayat (UC33) atau detail riwayat (UC34).
- **Type:** External
- **Relationships:**
  - Association: Pelaku UMKM
  - Include: —
  - Extend: —
  - Generalization: —
- **Normal Flow of Events:**
  1. Sistem meminta konfirmasi penghapusan.
  2. Pelaku mengonfirmasi.
  3. Sistem menghapus rencana beserta lokasi kunjungannya.
  4. Sistem menampilkan daftar riwayat terbaru.
- **Subflows:** —
- **Alternate/Exceptional Flows:**
  - 2a. Pelaku membatalkan: riwayat tidak berubah.
  - 3a. Penghapusan gagal: sistem menampilkan pesan dan riwayat tetap ada.

---

### Batasan Layanan

- Aplikasi tidak menyediakan impor CSV, pelacakan posisi secara langsung, daftar centang kunjungan, atau penjadwalan keberangkatan. Fokus aplikasi adalah perencanaan dan optimasi rute.
- Perkiraan waktu tiba hanya ditampilkan pada detail riwayat sebagai nilai turunan, bukan jadwal yang disimpan atau dijanjikan.
