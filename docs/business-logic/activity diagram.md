# Activity Diagram

# UC1: Gunakan Sebagai Tamu (Guest Mode)


- Code
    
    ```jsx
    @startuml UC1_ActivityDiagram
    
    title UC1: Gunakan sebagai Tamu (Guest Mode)
    
    skinparam ActivityBackgroundColor #E8F5E9
    skinparam ActivityBorderColor #2E7D32
    
    |User|
    start
    :Membuka aplikasi web;
    
    |Sistem|
    :Mendeteksi belum ada sesi login aktif;
    
    |User|
    :Menekan tombol "Gunakan sebagai Tamu";
    
    |Sistem|
    :Menampilkan pop-up informasi batasan mode Tamu;
    
    |User|
    if (Klik "Lanjutkan"?) then (Ya)
      
      |Sistem|
      :Mencoba mengakses localStorage browser;
      
      if (localStorage berhasil diakses?) then (Ya)
        :Membuat sesi sementara (Guest Session);
        :Mengarahkan User ke halaman Beranda;
        :Mengatur operasi CRUD selanjutnya ke localStorage;
        stop
      else (Tidak / Incognito Mode Strict)
        :Membatalkan pembuatan sesi Tamu;
        :Menampilkan pesan error browser tidak mendukung;
        stop
      endif
    
    else (Tidak / Klik "Batal")
      
      |Sistem|
      :Membatalkan pembuatan sesi Tamu;
      
      |User|
      :Tetap berada di Welcome Screen;
      stop
      
    endif
    
    @enduml
    ```
    

# UC2: Register Akun


- Code
    
    ```jsx
    @startuml UC2_ActivityDiagram
    
    title UC2: Register Akun
    
    skinparam ActivityBackgroundColor #E8F5E9
    skinparam ActivityBorderColor #2E7D32
    
    |User|
    start
    :Memilih opsi "Register";
    
    |Sistem|
    :Menampilkan halaman Daftar Akun Baru;
    
    |User|
    :Mengisi data (Nama, Email, Kata Sandi, Konfirmasi);
    :Mencentang checkbox Syarat & Ketentuan;
    :Mengklik tombol "Daftar";
    
    |Sistem|
    if (Validasi format input?) then (Tidak Valid)
      :Menolak submit & menampilkan pesan error spesifik;
      |User|
      :Memperbaiki input;
      stop
    else (Valid)
      |Sistem|
      :Mengirim data ke server;
      
      if (Koneksi ke server?) then (Gagal)
        :Menampilkan pesan error koneksi;
        stop
      else (Berhasil)
        :Memeriksa ketersediaan Email di Database;
        
        if (Email sudah terdaftar?) then (Ya)
          :Menolak pendaftaran & menampilkan error "Email sudah terdaftar";
          stop
        else (Tidak)
          :Mengenkripsi kata sandi (hashing);
          :Menyimpan data User baru ke Database;
          :Membuat sesi autentikasi (Auto-login);
          
          if (Terdapat data di localStorage mode Tamu?) then (Ya - Subflow S-1)
            :Menampilkan pop-up konfirmasi migrasi data;
            |User|
            if (Pindahkan data Tamu?) then (Setuju)
              |Sistem|
              :Memindahkan data localStorage ke Database;
              :Menghapus data di localStorage;
            else (Menolak)
              :Data localStorage tetap terpisah;
            endif
          else (Tidak)
            :Lanjutkan proses tanpa migrasi data;
          endif
          
          |Sistem|
          :Mengarahkan User ke halaman Beranda (Status Login);
          stop
        endif
      endif
    endif
    
    @enduml
    ```
    

# UC3: Login


- Code
    
    ```jsx
    @startuml UC3_ActivityDiagram
    
    title UC3: Login
    
    skinparam ActivityBackgroundColor #E8F5E9
    skinparam ActivityBorderColor #2E7D32
    
    |User|
    start
    :Memilih opsi "Login";
    
    |Sistem|
    :Menampilkan halaman Login;
    
    |User|
    if (Memilih metode login?) then (Email & Kata Sandi)
      :Memasukkan Email;
      :Memasukkan Kata Sandi;
      :Mengklik tombol "Masuk";
    
      |Sistem|
      if (Validasi format input?) then (Tidak Valid - E2)
        :Menolak submit & menampilkan error spesifik;
        stop
      else (Valid)
        :Mengirim kredensial ke server;
        
        if (Koneksi ke server?) then (Gagal - E3)
          :Menampilkan pesan error koneksi;
          stop
        else (Berhasil)
          if (Email & Kata Sandi cocok di DB?) then (Tidak - E1)
            :Menolak akses & menampilkan error "Email atau kata sandi salah";
            stop
          else (Cocok)
            :Membuat sesi autentikasi (JWT/Cookie);
          endif
        endif
      endif
    
    else (Login dengan Google - S2)
      |User|
      :Mengklik tombol "Masuk dengan Google";
    
      |Sistem|
      :Mengarahkan ke Google Consent Screen;
    
      |User|
      :Memilih akun Google & memberikan izin;
    
      |Sistem|
      if (Token Google valid?) then (Tidak - E5)
        :Membatalkan & menampilkan error "Gagal masuk dengan Google";
        stop
      else (Ya)
        if (Akun Google sudah terdaftar di DB?) then (Ya)
          :Membuat sesi autentikasi;
        else (Tidak - Auto Register)
          :Membuat akun baru otomatis dari data Google;
          :Membuat sesi autentikasi;
        endif
      endif
    endif
    
    |Sistem|
    if (Terdapat data di localStorage mode Tamu?) then (Ya - Subflow S-1)
      :Menampilkan pop-up konfirmasi migrasi data;
      |User|
      if (Gabungkan data Tamu?) then (Setuju)
        |Sistem|
        :Memindahkan data localStorage ke Database (Upsert);
        :Menghapus data di localStorage;
      else (Menolak)
        :Data localStorage tetap terpisah;
      endif
    else (Tidak)
      :Lanjutkan proses tanpa migrasi data;
    endif
    
    |Sistem|
    :Mengarahkan User ke halaman Beranda (Status Login);
    stop
    
    @enduml
    ```
    

# UC4: Logout


- Code
    
    ```jsx
    @startuml UC4_ActivityDiagram
    
    title UC4: Logout
    
    skinparam ActivityBackgroundColor #E8F5E9
    skinparam ActivityBorderColor #2E7D32
    
    |User|
    start
    :Membuka halaman Akun/Profil Pengguna;
    :Mengklik tombol "Keluar";
    
    |Sistem|
    :Menampilkan pop-up dialog konfirmasi;
    
    |User|
    if (Konfirmasi Logout?) then (Klik "Batal" - E1)
      
      |Sistem|
      :Menutup pop-up;
      
      |User|
      :Tetap berada di halaman Akun/Profil;
      stop
    
    else (Klik "Ya")
      
      |Sistem|
      if (Status User saat ini?) then (Mode Tamu - Subflow S1)
        :Menghapus sesi Tamu dari perangkat;
      else (Status Login - Normal)
        :Mengirim permintaan invalidate token ke server;
        
        if (Koneksi ke server?) then (Gagal - E2)
          :Tetap melakukan pembersihan lokal (keamanan perangkat);
          :Menampilkan notifikasi peringatan sesi server masih aktif;
        else (Berhasil)
          :Memutuskan/menghancurkan sesi di server;
        endif
      endif
      
      |Sistem|
      :Menghapus data sesi autentikasi dari cookies/localStorage;
      :Membersihkan state global aplikasi (frontend);
      :Mengarahkan User ke halaman Welcome Screen;
      stop
      
    endif
    
    @enduml
    ```
    

# UC5: Lihat Daftar Pelanggan


- Code
    
    ```jsx
    @startuml UC5_ActivityDiagram
    
    title UC5: Lihat Daftar Pelanggan
    
    skinparam ActivityBackgroundColor #E8F5E9
    skinparam ActivityBorderColor #2E7D32
    
    |User|
    start
    :Memilih menu "Pelanggan";
    
    |Sistem|
    :Mengambil data pelanggan dari penyimpanan;
    
    if (Berhasil mengambil data?) then (Gagal - E2)
      :Menampilkan pesan error koneksi;
      :Menyediakan tombol "Coba Lagi";
      stop
    else (Berhasil)
      if (Data pelanggan kosong?) then (Ya - E1)
        :Menampilkan halaman empty state "Belum ada pelanggan";
        :Menampilkan tombol CTA "Tambah Pelanggan";
        note right: Jika diklik, memicu UC6
        stop
      else (Tidak)
        :Menampilkan halaman Daftar Pelanggan;
        :Menampilkan search bar di bagian atas;
        :Menampilkan daftar dalam format kartu\n(Nama, Alamat, Estimasi Jarak, Opsi â‹®);
        :Menampilkan tombol "+" (Tambah Pelanggan);
        note right: User dapat memicu Subflow S1-S4
        stop
      endif
    endif
    
    @enduml
    ```
    

# UC6: Tambah Pelanggan


- Code
    
    ```jsx
    @startuml UC6_ActivityDiagram
    
    title UC6: Tambah Pelanggan
    
    skinparam ActivityBackgroundColor #E8F5E9
    skinparam ActivityBorderColor #2E7D32
    
    |User|
    start
    :Memicu aksi Tambah Pelanggan;
    
    |Sistem|
    :Menampilkan halaman Pilih Lokasi di Peta (UC15);
    
    |User|
    :Menentukan titik lokasi di peta;
    
    if (Aksi di peta?) then (Batal - E2)
      stop
    else (Konfirmasi Lokasi)
      |Sistem|
      :Menangkap koordinat;
      
      if (Reverse geocoding berhasil?) then (Ya)
        :Melakukan autofill alamat lengkap;
      else (Gagal - E3)
        :Mengosongkan kolom alamat & menampilkan pesan;
      endif
      
      :Menampilkan Form Tambah Pelanggan & mini-map;
      note right
        **Subflow S-1: Ubah Lokasi**
        Jika User menekan tombol "Ubah Lokasi di Peta"
        di halaman Form, sistem akan mengembalikan
        User ke halaman Peta (UC15) untuk memilih
        titik lokasi yang baru.
      end note
      
      |User|
      :Mengisi detail Pelanggan (Nama, Alamat, Telp, Catatan);
      
      if (Aksi pada form?) then (Batal - E4)
        stop
      else (Simpan Pelanggan)
        |Sistem|
        if (Data wajib terisi?) then (Tidak - E1)
          :Menampilkan error validasi;
          note right: User kembali memperbaiki form
          stop
        else (Ya)
          if (Mode Tamu & Storage Penuh?) then (Ya - E5)
            :Menampilkan pesan penyimpanan penuh;
            stop
          else (Tidak)
            :Menyimpan data pelanggan baru;
            :Menampilkan notifikasi sukses & redirect;
            stop
          endif
        endif
      endif
    endif
    
    @enduml
    ```
    

# UC7: Edit Pelanggan


- Code
    
    ```jsx
    @startuml UC7_ActivityDiagram
    
    title UC7: Edit Pelanggan
    
    skinparam ActivityBackgroundColor #E8F5E9
    skinparam ActivityBorderColor #2E7D32
    
    |User|
    start
    :Memicu aksi Edit Pelanggan;
    
    |Sistem|
    :Menampilkan form Edit (pre-filled) & mini-map dengan pin lama;
    
    |User|
    :Melakukan perubahan pada data teks (Nama/Telp/Catatan);
    
    if (Ingin mengubah lokasi?) then (Ya)
      |Sistem|
      :Menampilkan Pilih Lokasi di Peta (UC15);
      
      |User|
      :Memilih titik lokasi baru;
      
      if (Aksi di peta?) then (Batal - E2)
        |Sistem|
        :Menutup halaman peta;
        :Koordinat & alamat tetap menggunakan data lama;
      else (Konfirmasi Lokasi)
        |Sistem|
        :Menangkap koordinat baru;
        
        if (Reverse geocoding berhasil?) then (Ya)
          :Melakukan autofill alamat baru;
        else (Gagal - E3)
          :Mengosongkan/mempertahankan alamat & tampilkan pesan;
        endif
        
        :Memperbarui mini-map dengan pin baru;
      endif
      
    else (Tidak - Subflow S1)
    endif
    
    |User|
    if (Aksi pada form?) then (Batal - E4)
      stop
    else (Simpan Perubahan)
      |Sistem|
      if (Data wajib terisi?) then (Tidak - E1)
        :Menampilkan error validasi;
        stop
      else (Ya)
        :Memperbarui data pelanggan di penyimpanan;
        :Menampilkan notifikasi sukses & redirect;
        stop
      endif
    endif
    
    @enduml
    ```
    

# UC8: Hapus Pelanggan


- Code
    
    ```jsx
    @startuml UC8_ActivityDiagram
    
    title UC8: Hapus Pelanggan
    
    skinparam ActivityBackgroundColor #E8F5E9
    skinparam ActivityBorderColor #2E7D32
    
    |User|
    start
    :Memicu aksi "Hapus" pada pelanggan;
    
    |Sistem|
    :Menampilkan pop-up dialog konfirmasi;
    
    |User|
    if (Konfirmasi penghapusan?) then (Klik "Batal" - E1)
      
      |Sistem|
      :Menutup pop-up;
      
      |User|
      :Data pelanggan tetap aman;
      stop
    
    else (Klik "Hapus")
      
      |Sistem|
      :Memvalidasi status pelanggan;
      
      if (Pelanggan ada di rencana aktif?) then (Ya - E2)
        :Membatalkan proses hapus;
        :Menampilkan peringatan "Pelanggan sedang dijadwalkan";
        stop
      else (Tidak)
        :Menghapus data master pelanggan dari penyimpanan;
        note right
          **Subflow S-1: Soft Delete**
          Catatan riwayat kunjungan pelanggan
          ini di masa lalu tidak ikut terhapus.
          Sistem hanya mengubah tampilan nama
          di riwayat menjadi "[Pelanggan Dihapus]".
        end note
        
        if (Proses hapus berhasil?) then (Gagal - E3)
          :Menampilkan pesan error server/koneksi;
          stop
        else (Berhasil)
          :Memperbarui tampilan daftar pelanggan;
          :Menampilkan notifikasi sukses;
          stop
        endif
      endif
      
    endif
    
    @enduml
    ```
    

# UC9: Lihat Detail Pelanggan


- Code
    
    ```jsx
    @startuml UC9_ActivityDiagram
    
    title UC9: Lihat Detail Pelanggan
    
    skinparam ActivityBackgroundColor #E8F5E9
    skinparam ActivityBorderColor #2E7D32
    
    |User|
    start
    :Mengetuk kartu pelanggan di Daftar Pelanggan (UC5);
    
    |Sistem|
    :Mengambil data detail pelanggan dari penyimpanan;
    
    if (Data ditemukan?) then (Tidak - E1)
      :Menampilkan pesan error "Data tidak ditemukan";
      :Mengarahkan kembali ke halaman Daftar Pelanggan;
      stop
    else (Ya)
      :Menampilkan halaman Detail Pelanggan;
      :Menampilkan Informasi Pelanggan (Nama, Alamat, Telp, Catatan);
      
      if (Mini-map berhasil di-render?) then (Tidak - E2)
        :Hanya menampilkan teks koordinat (Lat & Lng);
        :Menampilkan pesan "Gagal memuat peta";
      else (Ya)
        :Menampilkan mini-map & pin lokasi;
      endif
      
      :Menampilkan tombol aksi ("Buka di Peta", "Edit", "Hapus");
      note right
        **Subflow S-1, S-2, S-3**
        - "Buka di Peta" membuka Google Maps (S-1)
        - "Edit" memicu UC7 (S-2)
        - "Hapus" memicu UC8 (S-3)
      end note
      stop
    endif
    
    @enduml
    ```
    

# UC10: Cari Pelanggan


- Code
    
    ```jsx
    @startuml UC10_ActivityDiagram
    
    title UC10: Cari Pelanggan
    
    skinparam ActivityBackgroundColor #E8F5E9
    skinparam ActivityBorderColor #2E7D32
    
    |User|
    start
    :Mengetuk search bar;
    
    |Sistem|
    :Menampilkan keyboard & fokuskan kursor;
    
    repeat
      |User|
      :Mengetik/mengubah kata kunci pencarian;
      
      |Sistem|
      if (Kata kunci kosong?) then (Ya - E2)
        :Menghapus filter pencarian;
        :Menampilkan kembali seluruh daftar pelanggan;
      else (Tidak)
        :Memfilter daftar berdasarkan Nama/Alamat secara real-time;
        
        if (Ada hasil yang cocok?) then (Tidak - E1)
          :Menampilkan empty state "Pelanggan tidak ditemukan";
        else (Ya)
          :Menampilkan daftar pelanggan yang cocok;
          note right
            User dapat mengetuk kartu
            untuk melihat detail (UC9),
            mengedit (UC7), atau
            mencentangnya (UC22)
          end note
        endif
      endif
      
    repeat while (Melanjutkan pencarian dengan kata kunci baru?) is (Ya - Subflow S1)
    ->Tidak;
    
    |User|
    :Selesai mencari / Menutup keyboard;
    
    |Sistem|
    :Menyembunyikan keyboard / Menampilkan daftar normal;
    
    stop
    
    @enduml
    
    ```
    

# UC11: Lihat Daftar Alamat


- Code
    
    ```jsx
    @startuml UC11_ActivityDiagram
    
    title UC11: Lihat Daftar Alamat
    
    skinparam ActivityBackgroundColor #E8F5E9
    skinparam ActivityBorderColor #2E7D32
    
    |User|
    start
    :Membuka menu "Alamat Tersimpan" dari halaman Profil;
    
    |Sistem|
    :Mengambil data alamat tersimpan dari penyimpanan;
    
    if (Berhasil mengambil data?) then (Gagal - E2)
      :Menampilkan pesan error koneksi;
      :Menyediakan tombol "Coba Lagi";
      stop
    else (Berhasil)
      if (Data alamat kosong?) then (Ya - E1)
        :Menampilkan halaman empty state "Belum ada alamat tersimpan";
        :Menampilkan tombol "Tambah Alamat Baru";
        note right: Jika diklik, memicu UC12 (S-1)
        stop
      else (Tidak)
        :Menampilkan halaman Daftar Alamat;
        :Menampilkan daftar dalam format kartu\n(Label/Nama, Alamat Lengkap);
        :Menampilkan tombol "Tambah Alamat Baru";
        note right
          **Subflow S-1 & S-2**
          S-1: Tombol "Tambah" memicu UC12
          S-2: Ketuk kartu untuk ke halaman Detail.
               Di Detail terdapat tombol:
               - "Edit" memicu UC13
               - "Hapus" memicu UC14
        end note
        stop
      endif
    endif
    
    @enduml
    ```
    

# UC12: Tambah Alamat


- Code
    
    ```jsx
    @startuml UC12_ActivityDiagram
    
    title UC12: Tambah Alamat
    
    skinparam ActivityBackgroundColor #E8F5E9
    skinparam ActivityBorderColor #2E7D32
    
    |User|
    start
    :Memicu aksi Tambah Alamat;
    
    |Sistem|
    :Menampilkan halaman Pilih Lokasi di Peta (UC15);
    
    |User|
    :Menentukan titik lokasi di peta;
    
    if (Aksi di peta?) then (Batal - E2)
      stop
    else (Konfirmasi Lokasi)
      |Sistem|
      :Menangkap koordinat;
      
      if (Reverse geocoding berhasil?) then (Ya)
        :Melakukan autofill alamat lengkap;
      else (Gagal - E3)
        :Mengosongkan kolom alamat & menampilkan pesan;
      endif
      
      :Menampilkan Form Tambah Alamat & mini-map;
      note right
        **Subflow S-1: Ubah Lokasi**
        Jika User menekan tombol "Ubah Lokasi di Peta",
        sistem mengembalikan User ke halaman Peta (UC15)
        untuk memilih titik lokasi yang baru.
      end note
      
      |User|
      :Mengisi detail (Nama Lokasi, Kategori, Alamat);
      
      if (Aksi pada form?) then (Batal - E4)
        stop
      else (Simpan Perubahan)
        |Sistem|
        if (Data wajib terisi?) then (Tidak - E1)
          :Menampilkan error validasi;
          stop
        else (Ya)
          :Menyimpan data alamat baru ke penyimpanan;
          :Menampilkan notifikasi sukses & redirect ke Daftar Alamat;
          stop
        endif
      endif
    endif
    
    @enduml
    ```
    

# UC13: Edit Alamat


- Code
    
    ```jsx
    @startuml UC13_ActivityDiagram
    
    title UC13: Edit Alamat
    
    skinparam ActivityBackgroundColor #E8F5E9
    skinparam ActivityBorderColor #2E7D32
    
    |User|
    start
    :Memicu aksi Edit Alamat;
    
    |Sistem|
    :Menampilkan form Edit (pre-filled) & mini-map dengan pin lama;
    
    |User|
    :Melakukan perubahan pada data teks (Nama, Kategori, Alamat);
    
    if (Ingin mengubah lokasi?) then (Ya)
      |Sistem|
      :Menampilkan Pilih Lokasi di Peta (UC15);
      
      |User|
      :Memilih titik lokasi baru;
      
      if (Aksi di peta?) then (Batal - E2)
        |Sistem|
        :Menutup halaman peta;
        :Koordinat & alamat tetap menggunakan data lama;
      else (Konfirmasi Lokasi)
        |Sistem|
        :Menangkap koordinat baru;
        
        if (Reverse geocoding berhasil?) then (Ya)
          :Melakukan autofill alamat baru;
        else (Gagal - E3)
          :Mengosongkan/mempertahankan alamat & tampilkan pesan;
        endif
        
        :Memperbarui mini-map dengan pin baru;
      endif
      
    else (Tidak - Subflow S1)
    endif
    
    |User|
    if (Aksi pada form?) then (Batal - E4)
      stop
    else (Simpan Perubahan)
      |Sistem|
      if (Data wajib terisi?) then (Tidak - E1)
        :Menampilkan error validasi;
        stop
      else (Ya)
        :Memperbarui data alamat di penyimpanan;
        :Menampilkan notifikasi sukses & redirect;
        stop
      endif
    endif
    
    @enduml
    ```
    

# UC14: Hapus Alamat


- Code
    
    ```jsx
    @startuml UC14_ActivityDiagram
    
    title UC14: Hapus Alamat
    
    skinparam ActivityBackgroundColor #E8F5E9
    skinparam ActivityBorderColor #2E7D32
    
    |User|
    start
    :Memicu aksi "Hapus" pada alamat;
    
    |Sistem|
    :Menampilkan pop-up dialog konfirmasi;
    
    |User|
    if (Konfirmasi penghapusan?) then (Klik "Batal" - E1)
      
      |Sistem|
      :Menutup pop-up;
      
      |User|
      :Data alamat tetap aman;
      stop
    
    else (Klik "Hapus")
      
      |Sistem|
      :Memvalidasi penggunaan alamat di rencana aktif;
      
      if (Alamat sedang dipakai di draft rute?) then (Ya - Subflow S1)
        :Menghapus data alamat dari penyimpanan;
        :Meriset Titik Awal/Akhir pada draft rencana (UC25);
        :Menampilkan peringatan "Alamat dihapus, titik rute direset";
        stop
      else (Tidak)
        :Menghapus data alamat dari penyimpanan;
        
        if (Proses hapus berhasil?) then (Gagal - E2)
          :Menampilkan pesan error server/koneksi;
          stop
        else (Berhasil)
          :Memperbarui tampilan daftar alamat;
          :Menampilkan notifikasi sukses;
          stop
        endif
      endif
      
    endif
    
    @enduml
    ```
    

# UC15: Pilih Lokasi di Peta


- Code
    
    ```jsx
    @startuml UC15_ActivityDiagram
    
    title UC15: Pilih Lokasi di Peta
    
    skinparam ActivityBackgroundColor #E8F5E9
    skinparam ActivityBorderColor #2E7D32
    
    |Sistem|
    start
    :Menampilkan halaman Peta interaktif & search bar;
    
    |User|
    repeat
      :Menentukan titik lokasi di peta;
      note right
        **Metode Penentuan:**
        - Tap/Geser Pin (Normal)
        - Cari Alamat (Subflow S1)
        - Input Manual Koordinat (Subflow S2)
      end note
      
      |Sistem|
      :Memperbarui posisi pin di peta;
      :Melakukan reverse geocoding;
      :Menampilkan alamat perkiraan di "Lokasi Terpilih";
    
    repeat while (Lokasi sudah sesuai?) is (Belum, pilih ulang)
    ->Ya, sudah sesuai;
    
    |User|
    if (Aksi selanjutnya?) then (Klik "Batal")
      |Sistem|
      :Menutup peta tanpa mengirim data;
      stop
    else (Klik "Konfirmasi Lokasi")
      |Sistem|
      :Mengambil data koordinat & alamat teks;
      :Mengirimkan data ke use case pemanggil;
      stop
    endif
    
    @enduml
    ```
    

# UC16 & UC17 :  Pengaturan Kendaraan (Konsumsi & Harga BBM)


- Code
    
    ```jsx
    @startuml UC16_UC17_ActivityDiagram
    
    title UC16 & UC17: Pengaturan Kendaraan (Konsumsi & Harga BBM)
    
    skinparam ActivityBackgroundColor #E8F5E9
    skinparam ActivityBorderColor #2E7D32
    
    |User|
    start
    :Membuka halaman "Pengaturan Kendaraan";
    
    |Sistem|
    :Menampilkan form pengaturan;
    :Menampilkan pilihan cepat (Preset) & kolom input manual;
    note right
      Preset Konsumsi BBM:
      - Motor Matic (45 km/L)
      - Motor Bebek (55 km/L)
      - Mobil (12 km/L)
      - Mobil Box (8 km/L)
      
      Jenis BBM (Harga):
      - Pertalite
      - Pertamax
      - Biosolar
      - Dexlite
    end note
    
    |User|
    if (Memilih metode input?) then (Pilih Preset)
      :Menekan tombol preset kendaraan/BBM;
      |Sistem|
      :Mengisi otomatis nilai input (Subflow S-1);
    else (Input Manual)
      |User|
      :Mengetikkan angka pada kolom km/Liter;
      :Mengetikkan angka pada kolom Harga per Liter;
    endif
    
    |User|
    :Menekan tombol "Simpan Perubahan";
    
    |Sistem|
    if (Nilai input valid > 0?) then (Tidak)
      :Menampilkan error validasi;
      stop
    else (Ya)
      :Menyimpan data pengaturan kendaraan;
      :Memperbarui state global aplikasi (untuk kalkulasi estimasi);
      :Menampilkan notifikasi sukses;
      stop
    endif
    
    @enduml
    ```
    

# UC18: Lihat Profil Pengguna


- Code
    
    ```jsx
    @startuml UC18_ActivityDiagram
    
    title UC18: Lihat Profil Pengguna
    
    skinparam ActivityBackgroundColor #E8F5E9
    skinparam ActivityBorderColor #2E7D32
    
    |User|
    start
    :Membuka menu Akun/Profil;
    
    |Sistem|
    :Mengambil data profil pengguna dari penyimpanan;
    :Menampilkan halaman Akun\n(Nama, Email);
    :Menampilkan daftar menu pengaturan;
    
    note right
      **Menu yang tersedia:**
      - Edit Profil (memicu UC19)
      - Pengaturan Kendaraan (UC16/17)
      - Alamat Tersimpan (UC11)
      - Keluar (memicu UC4)
    end note
    
    stop
    
    @enduml
    ```
    

# UC19: Edit Profil Pengguna


- Code
    
    ```jsx
    @startuml UC19_ActivityDiagram
    
    title UC19: Edit Profil Pengguna
    
    skinparam ActivityBackgroundColor #E8F5E9
    skinparam ActivityBorderColor #2E7D32
    
    |User|
    start
    :Memicu aksi Edit Profil;
    
    |Sistem|
    :Menampilkan form Edit Profil (pre-filled);
    
    |User|
    :Melakukan perubahan data\n(Nama, Email);
    
    if (Ingin mengubah Kata Sandi?) then (Ya)
      :Memasukkan Kata Sandi saat ini;
      :Memasukkan Kata Sandi baru;
      :Memasukkan Konfirmasi Kata Sandi baru;
    else (Tidak)
    endif
    
    :Menekan tombol "Simpan Perubahan";
    
    |Sistem|
    if (Validasi data berhasil?) then (Tidak)
      :Menampilkan pesan error validasi\n(Format salah / Konfirmasi tidak cocok / Kata sandi lama salah);
      stop
    else (Ya)
      :Memperbarui data profil di penyimpanan;
      :Menampilkan notifikasi sukses;
      stop
    endif
    
    @enduml
    ```
    

# UC20: Set Titik Awal Perjalanan


- Code
    
    ```jsx
    @startuml UC20_ActivityDiagram
    
    title UC20: Set Titik Awal Perjalanan
    
    skinparam ActivityBackgroundColor #E8F5E9
    skinparam ActivityBorderColor #2E7D32
    
    |User|
    start
    :Membuka halaman pembuatan rencana kunjungan (Step 1);
    
    |Sistem|
    :Menampilkan halaman "Tentukan Titik Awal";
    
    |User|
    :Memilih metode penentuan Titik Awal;
    note right
      **Metode Penentuan:**
      1. Gunakan GPS Saat Ini (Normal Flow)
      2. Pilih Alamat Tersimpan / Cepat (Subflow S-1 / UC21)
    end note
    
    |Sistem|
    if (Memilih Gunakan GPS & Izin lokasi diberikan?) then (Ya)
      :Membaca koordinat GPS perangkat;
    else (Tidak / GPS Ditolak - E1)
      :Menampilkan peringatan GPS tidak tersedia;
      :Meminta User memilih manual via Alamat Tersimpan (UC21);
      note right: User memicu Subflow S-1
    endif
    
    |Sistem|
    :Menetapkan koordinat sebagai Titik Awal;
    :Menampilkan informasi alamat lokasinya;
    
    |User|
    :Menekan tombol "Lanjutkan";
    
    |Sistem|
    :Menyimpan titik awal pada sesi rencana;
    :Mengarahkan ke Step 2 (Pilih Pelanggan / UC22);
    stop
    
    @enduml
    ```
    

# UC21: Pilih Alamat Tersimpan sebagai Titik Awal


- Code
    
    ```jsx
    @startuml UC21_ActivityDiagram
    
    title UC21: Pilih Alamat Tersimpan sebagai Titik Awal
    
    skinparam ActivityBackgroundColor #E8F5E9
    skinparam ActivityBorderColor #2E7D32
    
    |User|
    start
    :Memicu aksi pemilihan alamat dari halaman Set Titik Awal (UC20);
    
    if (Metode pemilihan?) then (Pilih Cepat - Subflow S1)
      :Menekan item Pilih Cepat (Rumah/Toko Utama);
    else (Pilih dari Alamat Tersimpan)
      |Sistem|
      :Mengambil daftar alamat tersimpan;
      
      if (Daftar alamat kosong?) then (Ya - E1)
        :Menampilkan empty state "Belum ada alamat tersimpan";
        :Menampilkan tombol "Tambah Alamat Baru";
        |User|
        if (Ingin menambah alamat?) then (Ya - Subflow S2)
          |Sistem|
          :Memicu use case Tambah Alamat (UC12);
          :Menetapkan alamat baru sebagai Titik Awal terpilih;
        else (Tidak)
          :Membatalkan proses;
          stop
        endif
      else (Tidak)
        :Menampilkan halaman daftar alamat;
        |User|
        :Mengetuk salah satu kartu alamat;
      endif
    endif
    
    |Sistem|
    :Menangkap data koordinat dari alamat terpilih;
    
    if (Data koordinat alamat valid?) then (Tidak - E3)
      :Menolak menetapkan sebagai titik awal;
      :Menampilkan pesan error "Lokasi alamat tidak valid. Silakan edit alamat";
      stop
    else (Ya)
      :Mengirimkan data koordinat & alamat ke use case pemanggil (UC20);
      :Menutup halaman daftar / kembali ke Set Titik Awal;
      stop
    endif
    
    @enduml
    ```
    

# UC22: Pilih Pelanggan untuk Dikunjungi


- Code
    
    ```jsx
    @startuml UC22_ActivityDiagram
    
    title UC22: Pilih Pelanggan untuk Dikunjungi
    
    skinparam ActivityBackgroundColor #E8F5E9
    skinparam ActivityBorderColor #2E7D32
    
    |User|
    start
    :Masuk ke Step 2 (Pilih Pelanggan);
    
    |Sistem|
    :Mengambil data daftar pelanggan;
    
    if (Daftar pelanggan kosong?) then (Ya - E2)
      :Menampilkan empty state "Belum ada pelanggan";
      :Menampilkan tombol "Tambah Pelanggan Baru";
      |User|
      if (Menekan tombol Tambah?) then (Ya - Subflow S2)
        |Sistem|
        :Memicu use case Tambah Pelanggan (UC6);
        :Men-auto-check pelanggan yang baru ditambahkan;
      else (Tidak)
        :Tetap menunggu di halaman empty state;
      endif
    else (Tidak)
      :Menampilkan daftar pelanggan (dengan checkbox) & search bar;
    endif
    
    |User|
    repeat
      :Melakukan aksi pada daftar;
      note right
        **Aksi yang tersedia:**
        - Mencentang/melepas centang pelanggan
        - Mencari pelanggan (Subflow S-1 / UC10)
        - Menambah pelanggan baru (Subflow S-2 / UC6)
      end note
    
      |Sistem|
      :Memperbarui state pemilihan;
      :Memperbarui floating bar\n(Terpilih: X Pelanggan);
    
      if (Jumlah tercentang >= 50?) then (Ya - E3)
        :Menonaktifkan checkbox pelanggan lainnya;
        :Menampilkan peringatan batas 50 titik;
      else (Tidak)
        :Checkbox pelanggan lainnya tetap aktif;
      endif
    
    repeat while (Ingin mengubah pilihan?) is (Ya)
    ->Tidak, lanjutkan;
    
    |User|
    :Menekan tombol "Lanjutkan" pada floating bar;
    
    |Sistem|
    if (Ada pelanggan yang tercentang?) then (Tidak - E1)
      :Membatalkan navigasi;
      :Menampilkan error "Pilih minimal 1 pelanggan";
      stop
    else (Ya)
      :Menyimpan daftar pelanggan terpilih sebagai destination nodes;
      :Mengarahkan ke Step 3 (Set Titik Akhir / UC23);
      stop
    endif
    
    @enduml
    ```
    

# UC23: Set Titik Akhir Perjalanan


- Code
    
    ```jsx
    @startuml UC23_ActivityDiagram
    
    title UC23: Set Titik Akhir Perjalanan
    
    skinparam ActivityBackgroundColor #E8F5E9
    skinparam ActivityBorderColor #2E7D32
    
    |User|
    start
    :Masuk ke Step 3 (Tentukan Titik Akhir);
    
    |Sistem|
    :Menampilkan halaman "Tentukan Titik Akhir";
    
    |User|
    :Memilih metode penentuan Titik Akhir;
    note right
      **Metode Penentuan:**
      1. Kembali ke Keberangkatan (Normal Flow)
      2. Gunakan GPS Saat Ini (Subflow S-1)
      3. Pilih dari Alamat Tersimpan (Subflow S-2 / UC21)
    end note
    
    |Sistem|
    if (Memilih Gunakan GPS & Izin ditolak?) then (Ya - E1)
      :Menampilkan peringatan GPS tidak tersedia;
      :Meminta User memilih metode lain;
      stop
    else (Tidak / Metode Lain)
      :Mendapatkan koordinat Titik Akhir;
      note right
        **Sumber Koordinat:**
        - Mengambil dari Titik Awal (Normal)
        - Membaca GPS Perangkat (S-1)
        - Mengambil dari Alamat Tersimpan (S-2)
      end note
      
      :Menetapkan koordinat sebagai Titik Akhir;
      
      if (Metode Kembali ke Keberangkatan?) then (Ya)
        :Menampilkan label "SAMA DENGAN AWAL";
      else (Tidak)
      endif
    endif
    
    |User|
    :Menekan tombol "Lanjut";
    
    |Sistem|
    :Menyimpan titik akhir pada sesi rencana;
    :Menengahkan peta & mengarahkan ke Step 4 (Konfirmasi / UC25);
    stop
    
    @enduml
    ```
    

# UC24: Ubah Titik Akhir Perjalanan


- Code
    
    ```jsx
    @startuml UC24_ActivityDiagram
    
    title UC24: Ubah Titik Akhir Perjalanan
    
    skinparam ActivityBackgroundColor #E8F5E9
    skinparam ActivityBorderColor #2E7D32
    
    |User|
    start
    :Menekan area/kartu "Titik Akhir"\npada halaman Konfirmasi (UC25);
    
    |Sistem|
    :Menampilkan halaman "Ubah Titik Akhir";
    
    |User|
    if (Aksi selanjutnya?) then (Klik "Batal" / Kembali - E1)
      
      |Sistem|
      :Membatalkan proses perubahan;
      :Kembali ke halaman Konfirmasi (UC25)\ntanpa mengubah data Titik Akhir;
      stop
    
    else (Memilih Titik Akhir Baru)
      
      :Memilih metode penentuan Titik Akhir;
      note right
        **Metode Penentuan:**
        1. Kembali ke Keberangkatan (Normal)
        2. Gunakan GPS Saat Ini (Subflow S-1)
        3. Pilih dari Alamat Tersimpan (Subflow S-2 / UC21)
      end note
      
      |Sistem|
      if (Memilih Gunakan GPS & Izin ditolak?) then (Ya - E2)
        :Menampilkan peringatan GPS tidak tersedia;
        :Meminta User memilih metode lain;
        stop
      else (Tidak / Metode Lain)
        :Mendapatkan koordinat Titik Akhir baru;
        :Memperbarui data Titik Akhir pada sesi rencana (Reassignment);
      endif
      
      |User|
      :Menekan tombol "Lanjut";
      
      |Sistem|
      :Menutup halaman ubah;
      :Mengarahkan kembali ke Konfirmasi (UC25)\ndengan Titik Akhir yang diperbarui;
      stop
      
    endif
    
    @enduml
    ```
    

# UC25:  Konfirmasi Rencana Kunjungan


- Code
    
    ```jsx
    @startuml UC25_ActivityDiagram
    
    title UC25: Konfirmasi Rencana Kunjungan
    
    skinparam ActivityBackgroundColor #E8F5E9
    skinparam ActivityBorderColor #2E7D32
    
    |User|
    start
    :Masuk ke Step 4 (Konfirmasi Rencana);
    
    |Sistem|
    :Menampilkan ringkasan rencana\n(Titik Awal, Daftar Pelanggan, Titik Akhir);
    :Menampilkan tombol "Optimasi Rute";
    
    |User|
    repeat
      :Memilih aksi pada halaman konfirmasi;
      note right
        **Subflow Revisi (S1, S2, S3):**
        - Klik Titik Awal -> memicu UC20
        - Klik Daftar Pelanggan -> memicu UC22
        - Klik Titik Akhir -> memicu UC24
      end note
    
      if (Jenis aksi?) then (Melakukan Revisi Data)
        |Sistem|
        :Memicu use case terkait;
        :Memperbarui tampilan ringkasan rencana;
      else (Klik "Optimasi Rute")
      endif
    
    repeat while (Ingin merevisi rencana lagi?) is (Ya)
    ->Tidak, lanjut optimasi;
    
    |Sistem|
    if (Data wajib lengkap?) then (Tidak - E1)
      :Menonaktifkan tombol Optimasi & menampilkan error;
      stop
    else (Ya)
      :Memicu use case Optimasi Rute / ACO (UC26);
      stop
    endif
    
    @enduml
    ```
    

# UC26: Optimasi Rute (ACO)


- Code
    
    ```jsx
    @startuml UC26_ActivityDiagram
    
    title UC26: Optimasi Rute (ACO)
    
    skinparam ActivityBackgroundColor #E8F5E9
    skinparam ActivityBorderColor #2E7D32
    
    |Sistem|
    start
    note left
      **PROSES BACKEND (ACO)**
      Algoritma berjalan di server.
      Frontend hanya menunggu
      dalam status loading.
    end note
    
    :Menerima parameter rencana dari UC25\n(Titik Awal, Pelanggan, Titik Akhir);
    
    :Menampilkan loading state di frontend\n("Sedang mengoptimasi rute...");
    
    :Meminta matriks jarak ke OSRM (UC27);
    
    if (Berhasil mendapatkan matriks jarak OSRM?) then (Tidak)
      :Menghitung matriks jarak Haversine (Fallback - S1);
    else (Ya)
    endif
    
    :Menginisialisasi parameter Algoritma ACO\n(Semut, Iterasi, Evaporation Rate, Beta);
    
    repeat
      :Meletakkan semut secara acak;
      :Menghitung probabilitas transisi;
      :Memperbarui jejak feromon;
      :Mencatat rute terpendek pada iterasi ini;
    repeat while (Iterasi maksimal tercapai?) is (Belum)
    ->Sudah;
    
    :Mengekstrak rute dengan jarak terpendek;
    
    :Memvalidasi hasil rute optimal;
    
    if (Rute valid?) then (Tidak - E1)
      :Menghentikan proses & menghapus loading state;
      :Menampilkan error "Gagal memproses optimasi rute";
      stop
    else (Ya)
      :Menghitung estimasi Jarak, Waktu, & BBM\n(menggunakan UC16/UC17);
      :Mengirimkan hasil ke frontend (UC28);
      stop
    endif
    
    @enduml
    
    ```
    

# UC27: Ambil Matriks Jarak Real dari OSRM


- Code
    
    ```jsx
    @startuml UC27_ActivityDiagram
    
    title UC27: Ambil Matriks Jarak Real dari OSRM
    
    skinparam ActivityBackgroundColor #E8F5E9
    skinparam ActivityBorderColor #2E7D32
    
    |Sistem|
    start
    note left
      **PROSES BACKEND**
      Use case ini berjalan secara otomatis
      di server tanpa interaksi User.
    end note
    
    :Menerima daftar koordinat dari proses ACO (UC26);
    :Menggabungkan koordinat menjadi array berurutan;
    :Memformat parameter URL OSRM Table API;
    
    :Melakukan HTTP GET Request ke Server OSRM;
    
    if (Koneksi ke OSRM berhasil?) then (Tidak - E1)
      :Mengirimkan sinyal error ke UC26\n(untuk memicu fallback Haversine);
      stop
    else (Ya / Berhasil)
      :Menerima respons JSON dari OSRM;
      
      if (Ada nilai null/infinity pada matriks?) then (Ya - E2)
        :Mendeteksi titik lokasi yang tidak terjangkau jalan raya;
        :Membatalkan proses & mengirim error ke UC26\n"Lokasi tidak dapat dijangkau";
        stop
      else (Tidak)
        :Mengekstrak data matriks jarak (meter)\ndan durasi waktu (detik) - Subflow S1;
        :Mengirimkan data matriks terstruktur kembali ke UC26;
        stop
      endif
    endif
    
    @enduml
    ```
    

# UC28: Lihat Hasil Rute Optimal


- Code
    
    ```jsx
    @startuml UC28_ActivityDiagram
    
    title UC28: Lihat Hasil Rute Optimal
    
    skinparam ActivityBackgroundColor #E8F5E9
    skinparam ActivityBorderColor #2E7D32
    
    |Sistem|
    start
    :Menerima data hasil optimasi dari UC26;
    :Mengarahkan User ke halaman Hasil Rute Optimal (Step 5);
    
    if (Data rute valid?) then (Tidak - E2)
      :Menampilkan halaman error state\n"Gagal menemukan rute optimal";
      stop
    else (Ya)
      :Merender peta interaktif (Leaflet);
      
      if (Peta & Polyline berhasil digambar?) then (Tidak - E1)
        :Menampilkan pesan "Gagal memuat peta";
        :Hanya menampilkan panel detail perjalanan secara tekstual;
      else (Ya)
        :Menggambar garis rute (polyline) di peta;
        :Menampilkan marker bernomor sesuai urutan ACO;
      endif
      
      :Menampilkan panel Detail Perjalanan\n(Daftar urutan kunjungan & jarak antar titik);
      :Mengeksekusi use case Lihat Estimasi (UC29);
      :Menampilkan tombol aksi;
      
      |User|
      :Melihat visualisasi rute & estimasi;
      note right
        **Subflow S-1:**
        Jika menekan tombol 
        "Buka di Google Maps",
        sistem memicu UC30
      end note
      
      stop
    endif
    
    @enduml
    ```
    

# UC29: Lihat Estimasi Jarak, Waktu, BBM


- Code
    
    ```jsx
    @startuml UC29_ActivityDiagram
    
    title UC29: Lihat Estimasi: Jarak, Waktu, BBM
    
    skinparam ActivityBackgroundColor #E8F5E9
    skinparam ActivityBorderColor #2E7D32
    
    |Sistem|
    start
    :Mengambil total jarak dan durasi dari sesi rute;
    
    if (Data durasi OSRM tersedia?) then (Tidak - E2)
      :Menghitung estimasi waktu berdasarkan kecepatan rata-rata kendaraan;
    else (Ya)
    endif
    
    :Mengambil pengaturan kendaraan User (UC16/17);
    
    if (Pengaturan kendaraan kosong?) then (Ya - E1)
      :Menggunakan nilai default (Motor Matic, Pertalite);
    else (Tidak)
    endif
    
    repeat
      :Menghitung Estimasi BBM\n(Total Jarak / Konsumsi BBM);
      :Menghitung Estimasi Biaya\n(Estimasi BBM * Harga BBM);
      :Menampilkan panel Estimasi\n(Jarak, Waktu, BBM, Biaya);
    
      |User|
      :Melihat ringkasan estimasi biaya operasional;
    
      if (Ingin mengubah pengaturan kendaraan?) then (Ya - Subflow S1)
        |Sistem|
        :Memicu use case Atur Kendaraan (UC16/UC17);
        :Menangkap perubahan state pengaturan;
      else (Tidak)
      endif
    
    repeat while (Pengaturan kendaraan berubah?) is (Ya, hitung ulang)
    ->Tidak, lanjutkan;
    
    stop
    
    @enduml
    ```
    

# UC30: Buka Rute di Google Maps


- Code
    
    ```jsx
    @startuml UC30_ActivityDiagram
    
    title UC30: Buka Rute di Google Maps
    
    skinparam ActivityBackgroundColor #E8F5E9
    skinparam ActivityBorderColor #2E7D32
    
    |User|
    start
    :Menekan tombol "Buka di Google Maps"\ndi halaman Hasil/Riwayat;
    
    |Sistem|
    :Menampilkan pop-up modal informasi navigasi;
    :Memvalidasi jumlah titik kunjungan;
    
    if (Jumlah titik kunjungan > 10?) then (Ya - Subflow S1)
      :Mengambil 10 titik pertama & menambah titik akhir sementara;
      :Memformat URL Google Maps (maks 10 titik);
      :Menampilkan peringatan "Batas 10 Titik per Rute";
      :Menampilkan label "Titik yang Dikirim (10)";
    else (Tidak)
      :Memformat URL Google Maps (semua titik);
      :Menampilkan label "Titik yang Dikirim";
    endif
    
    |User|
    if (Aksi pada modal?) then (Klik "Batal" - E1)
      |Sistem|
      :Menutup modal;
      stop
    else (Klik "Mulai Navigasi" / "Salin Link")
      if (Memilih Salin Link - S2?) then (Ya)
        |Sistem|
        :Menyalin URL ke clipboard perangkat;
        :Menampilkan notifikasi "Link berhasil disalin";
        stop
      else (Tidak / Mulai Navigasi)
        |Sistem|
        :Membuka URL Google Maps di tab baru\natau mengarahkan ke aplikasi native;
        stop
      endif
    endif
    
    @enduml
    ```
    

# UC31: Lihat Riwayat Rencana Kunjungan


- Code
    
    ```jsx
    @startuml UC31_ActivityDiagram
    
    title UC31: Lihat Riwayat Rencana Kunjungan
    
    skinparam ActivityBackgroundColor #E8F5E9
    skinparam ActivityBorderColor #2E7D32
    
    |User|
    start
    :Menekan tab "Riwayat" atau aksi cepat;
    
    |Sistem|
    :Mengambil data histori dari penyimpanan;
    
    if (Berhasil mengambil data?) then (Gagal - E2)
      :Menampilkan pesan error koneksi;
      :Menyediakan tombol "Coba Lagi";
      stop
    else (Berhasil)
      if (Data riwayat kosong?) then (Ya - E1)
        :Menampilkan halaman empty state "Belum ada riwayat";
        stop
      else (Tidak)
        :Menampilkan halaman "Riwayat" & search bar;
        :Menampilkan daftar rencana dalam format kartu\n(dikelompokkan per tanggal);
        note right
          **Subflow yang dapat dilakukan:**
          S-1: Ketuk kartu -> Lihat Detail (UC32)
          S-2: Ketik search bar -> Cari Riwayat
          S-3: Swipe/Ikon opsi -> Hapus (UC33)
        end note
        stop
      endif
    endif
    
    @enduml
    ```
    

# UC32: Lihat Detail Rencana dari Riwayat


- Code
    
    ```jsx
    @startuml UC32_ActivityDiagram
    
    title UC32: Lihat Detail Rencana dari Riwayat
    
    skinparam ActivityBackgroundColor #E8F5E9
    skinparam ActivityBorderColor #2E7D32
    
    |User|
    start
    :Mengetuk kartu riwayat pada halaman Riwayat (UC31);
    
    |Sistem|
    :Mengambil data detail rencana lampau berdasarkan ID;
    
    if (Data rencana ditemukan?) then (Tidak - E1)
      :Menampilkan pesan error "Data tidak ditemukan";
      :Mengarahkan kembali ke halaman Daftar Riwayat;
      stop
    else (Ya)
      :Memuat snapshot data rute;
      
      if (Ada pelanggan di rute yang sudah dihapus dari master?) then (Ya - E2)
        :Memberi label "[Pelanggan Dihapus]" pada baris tersebut;
      else (Tidak)
      endif
      
      :Menampilkan halaman Detail Rencana;
      :Menampilkan header (Tanggal, ID Unik);
      :Menampilkan ringkasan estimasi (Jarak, Waktu, Biasa BBM);
      :Menampilkan urutan Daftar Kunjungan & estimasi waktu tiba;
      :Menampilkan tombol "Buka di Google Maps";
      
      |User|
      :Melihat rekapitulasi rute lampau;
      note right
        **Subflow S-1 (Re-trace):**
        Jika menekan tombol "Buka di Google Maps",
        sistem memicu UC30 menggunakan
        koordinat dari snapshot riwayat.
      end note
      
      stop
    endif
    
    @enduml
    ```
    

# UC33: Hapus Rencana Lampau


- Code
    
    ```jsx
    @startuml UC33_ActivityDiagram
    
    title UC33: Hapus Rencana Lampau
    
    skinparam ActivityBackgroundColor #E8F5E9
    skinparam ActivityBorderColor #2E7D32
    
    |User|
    start
    :Memicu aksi "Hapus" pada kartu riwayat\n(Swipe / Ikon opsi);
    
    |Sistem|
    :Menampilkan pop-up dialog konfirmasi\n"Tindakan ini tidak dapat dibatalkan";
    
    |User|
    if (Konfirmasi penghapusan?) then (Klik "Batal" - S1)
      
      |Sistem|
      :Menutup pop-up;
      
      |User|
      :Data riwayat tetap aman;
      stop
    
    else (Klik "Hapus")
      
      |Sistem|
      :Menghapus data rencana & snapshot dari penyimpanan;
      
      if (Proses hapus berhasil?) then (Gagal - E1)
        :Menampilkan pesan error "Gagal menghapus rencana";
        stop
      else (Berhasil)
        :Memperbarui tampilan daftar riwayat\n(Menghilangkan kartu yang dihapus);
        :Menampilkan notifikasi sukses;
        stop
      endif
      
    endif
    
    @enduml
    ```
