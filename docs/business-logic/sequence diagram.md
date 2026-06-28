# Sequence Diagram

# UC1: Gunakan Sebagai Tamu (Guest Mode)


- Code
    
    ```jsx
    @startuml UC1_SequenceDiagram_V2
    
    autonumber
    
    actor "User (Pelaku UMKM)" as User
    participant "Next.js\n(Client/Browser)" as Client
    database "Browser\n(localStorage)" as LS
    
    title UC1: Gunakan sebagai Tamu (Guest Mode)
    
    User -> Client : Membuka aplikasi web
    activate Client
    
    Client -> Client : Memeriksa sesi login (Supabase Token)
    note right: Sistem mendeteksi belum ada sesi aktif
    
    Client -> User : Menampilkan Welcome Screen\n(Opsi Login, Register, Guest)
    activate User
    
    User -> Client : Menekan tombol "Gunakan sebagai Tamu"
    deactivate User
    
    Client -> User : Menampilkan pop-up informasi batasan mode Tamu
    
    alt Klik "Lanjutkan" (Normal Flow)
        activate User
        User -> Client : Klik "Lanjutkan"
        deactivate User
        
        Client -> LS : Mencoba akses & membuat sesi Tamu
        activate LS
        
        alt localStorage berhasil diakses
            LS --> Client : Sesi Tamu berhasil dibuat
            deactivate LS
            
            Client -> Client : Mengatur state global aplikasi ke mode Tamu\n(Semua operasi CRUD mengarah ke LS)
            
            Client -> User : Mengarahkan ke halaman Beranda
        else localStorage gagal diakses (E-1: Incognito Strict)
            LS --> Client : Error / Akses ditolak
            deactivate LS
            
            Client -> Client : Membatalkan pembuatan sesi
            Client -> User : Menampilkan pesan error browser tidak mendukung
        end
        
    else Klik "Batal" (Subflow S-1)
        activate User
        User -> Client : Klik "Batal" atau tutup pop-up
        deactivate User
        
        Client -> Client : Membatalkan pembuatan sesi Tamu
        Client -> User : Tetap berada di Welcome Screen
    end
    
    deactivate Client
    
    @enduml
    ```
    

# UC2: Register Akun


- Code
    
    ```jsx
    @startuml UC2_SequenceDiagram_V2
    
    autonumber
    
    actor "User (Pelaku UMKM)" as User
    participant "Next.js\n(Client/Browser)" as Client
    participant "Next.js\n(Server Action/API)" as Server
    participant "Supabase Auth" as Auth
    database "Database\n(Supabase via Prisma)" as DB
    database "Browser\n(localStorage)" as LS
    
    title UC2: Register Akun
    
    User -> Client : Membuka halaman Register
    activate Client
    
    Client -> User : Menampilkan form Daftar Akun Baru
    activate User
    
    User -> Client : Mengisi data & menekan tombol "Daftar"
    deactivate User
    
    Client -> Client : Validasi input format client-side\n(Wajib diisi, Email valid, Sandi >=8, dll)
    
    alt Validasi Gagal (E-2, E-3, E-4)
        Client -> User : Menampilkan pesan error spesifik pada form
    else Validasi Berhasil
        Client -> Server : Panggil Server Action: register()\n(Nama, Email, Kata Sandi)
        activate Server
        
        Server -> Auth : signUp({ email, password, options: { data: { full_name } } })
        activate Auth
        
        alt Email sudah terdaftar (E-1)
            Auth --> Server : Error: User already registered
            deactivate Auth
            Server --> Client : Return Error 409 Conflict
            Client -> User : Menampilkan error "Email sudah terdaftar"
            
        else Registrasi Supabase Berhasil
            Auth --> Server : Return User & Session Token
            deactivate Auth
            
            Server -> DB : Prisma: create User\n(userId dari Auth, fuel_consumption default, dll)
            activate DB
            DB --> Server : User profil tersimpan
            deactivate DB
            
            Server --> Client : Return Success + Session Token
            deactivate Server
            
            Client -> Client : Menyimpan Session Token (Supabase Client)
            
            opt Subflow S-1: Migrasi Data Tamu
                Client -> LS : Mengecek apakah ada data Guest
                activate LS
                
                alt Terdapat data di localStorage
                    LS --> Client : Mengembalikan data Guest
                    deactivate LS
                    
                    Client -> User : Menampilkan pop-up konfirmasi migrasi
                    activate User
                    User -> Client : Klik "Setuju" migrasi data
                    deactivate User
                    
                    Client -> Server : Panggil Server Action: migrateGuestData()\n(Data Pelanggan/Alamat + Token)
                    activate Server
                    Server -> DB : Prisma: createMany Customers & Addresses
                    activate DB
                    DB --> Server : Data berhasil dipindah
                    deactivate DB
                    Server --> Client : Return Migrasi Sukses
                    deactivate Server
                    
                    Client -> LS : Menghapus data Guest dari localStorage
                    activate LS
                    LS --> Client : Data localStorage dihapus
                    deactivate LS
                    
                else Tidak ada data Guest
                    LS --> Client : Kosong
                    deactivate LS
                end
            end
            
            Client -> Client : Mengatur state global ke status "Login"
            Client -> User : Mengarahkan ke halaman Beranda
        end
    end
    
    deactivate Client
    
    @enduml
    ```
    

# UC3: Login


- Code
    
    ```jsx
    @startuml UC3_SequenceDiagram
    
    autonumber
    
    actor "User (Pelaku UMKM)" as User
    participant "Next.js\n(Client/Browser)" as Client
    participant "Next.js\n(Server Action/API)" as Server
    participant "Supabase Auth" as Auth
    database "Database\n(Supabase via Prisma)" as DB
    database "Browser\n(localStorage)" as LS
    
    title UC3: Login
    User -> Client : Membuka halaman Login
    activate Client
    
    Client -> User : Menampilkan form Login\n(Opsi Email/Password & Google OAuth)
    
    alt Alur Email & Password (Normal Flow)
        activate User
        User -> Client : Memasukkan Email & Sandi, klik "Masuk"
        deactivate User
        
        Client -> Client : Validasi input format (E-2)
        
        Client -> Server : Panggil Server Action: login(email, password)
        activate Server
        Server -> Auth : signInWithPassword({ email, password })
        activate Auth
        
        alt Kredensial Tidak Valid (E-1)
            Auth --> Server : Error: Invalid login credentials
            deactivate Auth
            Server --> Client : Return Error 401 Unauthorized
            Client -> User : Menampilkan pesan "Email atau kata sandi salah"
            
        else Kredensial Valid
            Auth --> Server : Return User & Session Token
            deactivate Auth
            
            Server -> DB : Prisma: findUserById (Sinkronisasi data jika perlu)
            activate DB
            DB --> Server : Data User ditemukan
            deactivate DB
            
            Server --> Client : Return Success + Session Token
            deactivate Server
            
            Client -> Client : Menyimpan Session Token (Supabase Client)
            
        end
    
    else Alur Google OAuth (Subflow S-2)
        activate User
        User -> Client : Klik tombol "Masuk dengan Google"
        deactivate User
        
        Client -> Auth : signInWithOAuth({ provider: 'google' })
        activate Auth
        Auth --> Client : Return Google OAuth URL
        deactivate Auth
        
        Client -> User : Redirect ke halaman Google Consent Screen
        activate User
        User -> Client : Memilih akun Google & memberikan izin
        deactivate User
        
        Client -> Server : Callback URL dengan Authorization Code
        activate Server
        Server -> Auth : exchangeCodeForSession(code)
        activate Auth
        
        alt Gagal Autentikasi Google (E-5)
            Auth --> Server : Error: Token verification failed
            deactivate Auth
            Server --> Client : Return Error
            Client -> User : Menampilkan "Gagal masuk dengan Google"
            
        else Berhasil
            Auth --> Server : Return User & Session Token
            deactivate Auth
            
            opt Akun Google belum terdaftar (Auto-Register)
                Server -> DB : Prisma: create User\n(Dari data Google: Nama, Email)
                activate DB
                DB --> Server : User baru tersimpan
                deactivate DB
            end
            
            Server --> Client : Return Success + Session Token
            deactivate Server
            
            Client -> Client : Menyimpan Session Token
            
        end
    end
    
    ' === BLOK MIGRASI DATA TAMU (Subflow S-1) ===
    ' Blok ini berjalan JIKA login berhasil (dari salah satu alur di atas)
    
    opt Subflow S-1: Migrasi Data Tamu (Jika login sukses)
        Client -> LS : Mengecek apakah ada data Guest
        activate LS
        
        alt Terdapat data di localStorage
            LS --> Client : Mengembalikan data Guest
            deactivate LS
            
            Client -> User : Menampilkan pop-up konfirmasi migrasi
            activate User
            User -> Client : Klik "Setuju" migrasi data
            deactivate User
            
            Client -> Server : Panggil Server Action: migrateGuestData()\n(Data + Token)
            activate Server
            Server -> DB : Prisma: upsert Data Pelanggan/Alamat
            activate DB
            DB --> Server : Data berhasil dipindah
            deactivate DB
            Server --> Client : Return Migrasi Sukses
            deactivate Server
            
            Client -> LS : Menghapus data Guest dari localStorage
            activate LS
            LS --> Client : Data localStorage dihapus
            deactivate LS
            
        else Tidak ada data Guest
            LS --> Client : Kosong
            deactivate LS
        end
    end
    
    Client -> Client : Mengatur state global ke status "Login"
    Client -> User : Mengarahkan ke halaman Beranda
    
    deactivate Client
    
    @enduml
    ```
    

# UC4: Logout


- Code
    
    ```jsx
    @startuml UC4_SequenceDiagram
    
    autonumber
    
    actor "User (Pelaku UMKM)" as User
    participant "Next.js\n(Client/Browser)" as Client
    participant "Supabase Auth" as Auth
    database "Browser\n(localStorage)" as LS
    
    title UC4: Logout
    
    User -> Client : Menekan tombol "Keluar"
    activate Client
    
    Client -> User : Menampilkan pop-up konfirmasi\n"Apakah Anda yakin ingin keluar?"
    
    alt Klik "Batal" (E-1)
        activate User
        User -> Client : Klik "Batal"
        deactivate User
        
        Client -> Client : Menutup pop-up
        Client -> User : Tetap berada di halaman Akun/Profil
        
    else Klik "Ya" (Konfirmasi Logout)
        activate User
        User -> Client : Klik "Ya"
        deactivate User
        
        alt Status Mode Tamu (Subflow S-1)
            Client -> LS : Menghapus sesi & data Tamu
            activate LS
            LS --> Client : Data Tamu berhasil dihapus
            deactivate LS
            
        else Status Login (Normal Flow)
            Client -> Auth : signOut()\n(Mengirim permintaan invalidate token)
            activate Auth
            
            alt Koneksi ke Auth Gagal (E-2)
                Auth --> Client : Error / Timeout
                deactivate Auth
                
                Client -> Client : Tetap melakukan pembersihan lokal\n(Hapus token dari client demi keamanan)
                Client -> User : Menampilkan notifikasi peringatan\n"Anda keluar dari perangkat ini, namun sesi mungkin masih aktif di server"
                
            else Berhasil Invalidate di Server
                Auth --> Client : Sesi server berhasil dihancurkan
                deactivate Auth
            end
            
        end
        
        Client -> Client : Membersihkan state global aplikasi\n(Menghapus data user dari memori)
        Client -> User : Mengarahkan ke halaman Welcome Screen
        
    end
    
    deactivate Client
    
    @enduml
    ```
    

# UC5:  **Lihat Daftar Pelanggan**


- Code
    
    ```jsx
    @startuml UC5_SequenceDiagram
    
    autonumber
    
    actor "User (Pelaku UMKM)" as User
    participant "Next.js\n(Client/Browser)" as Client
    participant "Next.js\n(Server Action/API)" as Server
    database "Database\n(Supabase via Prisma)" as DB
    database "Browser\n(localStorage)" as LS
    
    title UC5: Lihat Daftar Pelanggan
    
    User -> Client : Menekan tab "Pelanggan"
    activate Client
    
    Client -> Client : Memeriksa status autentikasi\n(Login atau Tamu)
    
    alt Status Login (Fetch dari Server)
        Client -> Server : Panggil Server Action: getCustomers()
        activate Server
        Server -> DB : Prisma: findMany Customers\n(where: userId == currentUser)
        activate DB
        
        alt Koneksi Gagal (E-2)
            DB --> Server : Error / Timeout
            deactivate DB
            Server --> Client : Return Error
            Client -> User : Menampilkan pesan error koneksi\ndan tombol "Coba Lagi"
        else Berhasil Ambil Data
            DB --> Server : Return Daftar Pelanggan
            deactivate DB
            Server --> Client : Return Daftar Pelanggan
            deactivate Server
        end
        
    else Status Tamu (Fetch dari Local)
        Client -> LS : getItem('guest_customers')
        activate LS
        LS --> Client : Return Data JSON Pelanggan
        deactivate LS
    end
    
    Client -> Client : Menghitung estimasi jarak (Haversine)\nuntuk setiap pelanggan dari GPS User
    
    alt Data Pelanggan Kosong (E-1)
        Client -> User : Menampilkan halaman empty state\n"Belum ada pelanggan" + Tombol Tambah
    else Data Pelanggan Ditemukan
        Client -> User : Menampilkan Daftar Pelanggan\n(Search bar, Kartu Pelanggan, Tombol "+")
    end
    
    deactivate Client
    
    @enduml
    ```
    

# UC6: Tambah Pelanggan


- Code
    
    ```jsx
    @startuml UC6_SequenceDiagram
    
    autonumber
    
    actor "User (Pelaku UMKM)" as User
    participant "Next.js\n(Client/Browser)" as Client
    participant "Next.js\n(Server Action/API)" as Server
    participant "Geocoding API\n(Nominatim/OSRM)" as GeoAPI
    database "Database\n(Supabase via Prisma)" as DB
    database "Browser\n(localStorage)" as LS
    
    title UC6: Tambah Pelanggan
    
    User -> Client : Menekan tombol "+" Tambah Pelanggan
    activate Client
    
    Client -> User : Menampilkan halaman Peta (React-Leaflet)
    
    User -> Client : Menentukan titik lokasi & klik "Konfirmasi Lokasi"
    
    alt Membatalkan di Peta (E-2)
        User -> Client : Klik "Batal" atau tombol kembali
        Client -> Client : Membatalkan proses
        Client -> User : Kembali ke halaman sebelumnya
        
    else Melanjutkan Konfirmasi Lokasi
        Client -> Client : Menangkap koordinat (lat, lng)
        
        Client -> Server : Panggil Server Action: reverseGeocode(lat, lng)
        activate Server
        Server -> GeoAPI : Request Reverse Geocoding
        activate GeoAPI
        
        alt Reverse Geocoding Gagal (E-3)
            GeoAPI --> Server : Error / No Result
            deactivate GeoAPI
            Server --> Client : Return null / empty address
            deactivate Server
            Client -> Client : Mengosongkan kolom alamat pada form
            Client -> User : Menampilkan pesan "Alamat tidak terdeteksi otomatis"
            
        else Reverse Geocoding Berhasil
            GeoAPI --> Server : Return Address Text
            deactivate GeoAPI
            Server --> Client : Return Address Text
            deactivate Server
        end
        
        Client -> User : Menampilkan Form Tambah Pelanggan\n(Autofill alamat & Mini-map)
        
        loop Subflow S-1: Ubah Lokasi (Opsional)
            User -> Client : Klik "Ubah Lokasi di Peta"
            Client -> User : Menampilkan ulang halaman Peta
            note right: User mengulang proses\npemilihan lokasi dari awal
        end
        
        User -> Client : Mengisi detail pelanggan & klik "Simpan"
        
        alt Membatalkan Form (E-4)
            User -> Client : Klik "Batal"
            Client -> Client : Membuang data form
            Client -> User : Kembali ke halaman sebelumnya
            
        else Menyimpan Data
            Client -> Client : Validasi input client-side (Nama, Alamat)
            
            alt Data Wajib Tidak Lengkap (E-1)
                Client -> User : Menampilkan error validasi pada form
                
            else Data Valid
                Client -> Client : Memeriksa status autentikasi
                
                alt Status Login
                    Client -> Server : Panggil Server Action: createCustomer(data)
                    activate Server
                    Server -> DB : Prisma: create Customer\n(data + userId)
                    activate DB
                    DB --> Server : Customer tersimpan
                    deactivate DB
                    Server --> Client : Return Success
                    deactivate Server
                    
                else Status Tamu
                    Client -> LS : setItem('guest_customers', newData)
                    activate LS
                    
                    alt Penyimpanan Lokal Penuh (E-5)
                        LS --> Client : Error Quota Exceeded
                        deactivate LS
                        Client -> User : Menampilkan pesan "Penyimpanan perangkat penuh"
                        
                    else Berhasil Simpan Lokal
                        LS --> Client : Data tersimpan
                        deactivate LS
                    end
                    
                end
                
                Client -> User : Menampilkan notifikasi sukses\ndan redirect ke halaman sebelumnya
            end
        end
    end
    
    deactivate Client
    
    @enduml
    ```
    

# UC7: Edit Pelanggan


- Code
    
    ```jsx
    @startuml UC7_SequenceDiagram
    
    autonumber
    
    actor "User (Pelaku UMKM)" as User
    participant "Next.js\n(Client/Browser)" as Client
    participant "Next.js\n(Server Action/API)" as Server
    participant "Geocoding API\n(Nominatim/OSRM)" as GeoAPI
    database "Database\n(Supabase via Prisma)" as DB
    database "Browser\n(localStorage)" as LS
    
    title UC7: Edit Pelanggan
    
    User -> Client : Memicu aksi Edit Pelanggan
    activate Client
    
    Client -> User : Menampilkan form Edit (pre-filled) & mini-map dengan pin lama
    
    alt Membatalkan Edit (E-4)
        activate User
        User -> Client : Klik "Batal" atau tombol kembali
        deactivate User
        Client -> Client : Membuang semua perubahan (data tetap versi lama)
        Client -> User : Kembali ke halaman sebelumnya
        
    else Melanjutkan Edit
        User -> Client : Melakukan perubahan pada data teks (Nama/Telp/Catatan)
        
        alt Ingin Mengubah Lokasi (Normal Flow - Bagian Peta)
            activate User
            User -> Client : Klik "Ubah Lokasi di Peta"
            deactivate User
            
            Client -> User : Menampilkan halaman Peta (UC15)
            
            alt Membatalkan di Peta (E-2)
                User -> Client : Klik "Batal" atau kembali
                Client -> Client : Menutup halaman peta
                Client -> User : Kembali ke form Edit\n(Koordinat & alamat tetap menggunakan data LAMA)
                
            else Konfirmasi Lokasi Baru
                User -> Client : Menentukan lokasi baru & klik "Konfirmasi"
                Client -> Client : Menangkap koordinat baru (lat, lng)
                
                Client -> Server : Panggil Server Action: reverseGeocode(lat, lng)
                activate Server
                Server -> GeoAPI : Request Reverse Geocoding
                activate GeoAPI
                
                alt Reverse Geocoding Gagal (E-3)
                    GeoAPI --> Server : Error / No Result
                    deactivate GeoAPI
                    Server --> Client : Return null / empty address
                    deactivate Server
                    Client -> Client : Mempertahankan alamat lama / mengosongkan kolom
                    Client -> User : Menampilkan pesan "Alamat tidak terdeteksi otomatis"
                    
                else Reverse Geocoding Berhasil
                    GeoAPI --> Server : Return Address Text
                    deactivate GeoAPI
                    Server --> Client : Return Address Text
                    deactivate Server
                end
                
                Client -> Client : Autofill alamat baru & memperbarui mini-map
            end
            
        else Tidak Mengubah Lokasi (Subflow S-1)
            Client -> Client : Lewati langkah peta\n(Koordinat & alamat tetap menggunakan data LAMA)
        end
        
        User -> Client : Klik "Simpan Perubahan"
        
        Client -> Client : Validasi input client-side (Nama, Alamat)
        
        alt Data Wajib Tidak Lengkap (E-1)
            Client -> User : Menampilkan error validasi pada form
            
        else Data Valid
            Client -> Client : Memeriksa status autentikasi
            
            alt Status Login
                Client -> Server : Panggil Server Action: updateCustomer(id, data)
                activate Server
                Server -> DB : Prisma: update Customer\n(where: id, data: newData)
                activate DB
                DB --> Server : Customer terupdate
                deactivate DB
                Server --> Client : Return Success
                deactivate Server
                
            else Status Tamu
                Client -> LS : update item di 'guest_customers'
                activate LS
                LS --> Client : Data tersimpan
                deactivate LS
            end
            
            Client -> User : Menampilkan notifikasi sukses & redirect
        end
    end
    
    deactivate Client
    
    @enduml
    ```
    

# UC8: Hapus Pelanggan


- Code
    
    ```jsx
    @startuml UC8_SequenceDiagram
    
    autonumber
    
    actor "User (Pelaku UMKM)" as User
    participant "Next.js\n(Client/Browser)" as Client
    participant "Next.js\n(Server Action/API)" as Server
    database "Database\n(Supabase via Prisma)" as DB
    database "Browser\n(localStorage)" as LS
    
    title UC8: Hapus Pelanggan
    
    User -> Client : Memicu aksi "Hapus" pada pelanggan
    activate Client
    
    Client -> User : Menampilkan pop-up dialog konfirmasi\n"Apakah Anda yakin ingin menghapus?"
    
    alt Klik "Batal" (E-1)
        activate User
        User -> Client : Klik "Batal"
        deactivate User
        Client -> Client : Menutup pop-up
        
    else Klik "Hapus" (Konfirmasi)
        activate User
        User -> Client : Klik "Hapus"
        deactivate User
        
        Client -> Client : Memvalidasi status pelanggan\n(Mengecek state rencana kunjungan aktif / draft)
        
        alt Pelanggan sedang dalam rencana aktif (E-2)
            Client -> User : Menampilkan peringatan\n"Pelanggan ini sedang dijadwalkan"
            
        else Pelanggan tidak dalam rencana aktif
            Client -> Client : Memeriksa status autentikasi
            
            alt Status Login
                Client -> Server : Panggil Server Action: deleteCustomer(customerId)
                activate Server
                
                alt Gagal Koneksi / Server Error (E-3)
                    Server --> Client : Return Error
                    deactivate Server
                    Client -> User : Menampilkan pesan "Gagal menghapus. Coba lagi nanti"
                    
                else Proses Berhasil
                    Server -> DB : Prisma: delete Customer\n(where: id == customerId)
                    activate DB
                    note right of DB : **Konsep Snapshotting (S-1)**\nTabel PlanItem tidak ikut terhapus.\nKolom customer_id diset NULL,\ntapi snapshot_name tetap ada.
                    DB --> Server : Customer berhasil dihapus dari master
                    deactivate DB
                    Server --> Client : Return Success
                    deactivate Server
                    
                    Client -> Client : Memperbarui tampilan daftar pelanggan
                    Client -> User : Menampilkan notifikasi sukses
                end
                
            else Status Tamu
                Client -> LS : Remove item dari array 'guest_customers'
                activate LS
                LS --> Client : Data berhasil dihapus dari localStorage
                deactivate LS
                
                Client -> Client : Memperbarui tampilan daftar pelanggan
                Client -> User : Menampilkan notifikasi sukses
                
            end
        end
    end
    
    deactivate Client
    
    @enduml
    ```
    

# UC9: Lihat Detail Pelanggan


- Code
    
    ```jsx
    @startuml UC9_SequenceDiagram
    
    autonumber
    
    actor "User (Pelaku UMKM)" as User
    participant "Next.js\n(Client/Browser)" as Client
    participant "Next.js\n(Server Action/API)" as Server
    database "Database\n(Supabase via Prisma)" as DB
    database "Browser\n(localStorage)" as LS
    
    title UC9: Lihat Detail Pelanggan
    
    User -> Client : Mengetuk kartu pelanggan di Daftar (UC5)
    activate Client
    
    Client -> Client : Mengecek ketersediaan data detail di state lokal/cache
    
    alt Data Detail Belum Ada di Client (Perlu Fetch)
        Client -> Client : Memeriksa status autentikasi
        
        alt Status Login
            Client -> Server : Panggil Server Action: getCustomerById(id)
            activate Server
            Server -> DB : Prisma: findUnique Customer\n(where: id == customerId)
            activate DB
            
            alt Data Tidak Ditemukan (E-1)
                DB --> Server : Return null
                deactivate DB
                Server --> Client : Return Not Found
                deactivate Server
                Client -> User : Menampilkan pesan "Data pelanggan tidak ditemukan"
                Client -> Client : Mengarahkan kembali ke halaman Daftar Pelanggan
                deactivate Client
                
            else Data Ditemukan
                DB --> Server : Return Data Customer
                deactivate DB
                Server --> Client : Return Data Customer
                deactivate Server
            end
            
        else Status Tamu
            Client -> LS : getItem('guest_customers') & find by id
            activate LS
            LS --> Client : Return Data Customer
            deactivate LS
        end
        
    else Data Detail Sudah Ada di Client (Dari cache state UC5)
        Client -> Client : Menggunakan data dari state lokal
    end
    
    Client -> User : Menampilkan halaman Detail Pelanggan\n(Informasi teks: Nama, Alamat, Telp, Catatan)
    
    Client -> Client : Me-render komponen Mini-map (React-Leaflet)
    
    alt Gagal Memuat Tile Peta (E-2)
        Client -> User : Hanya menampilkan teks koordinat\n& pesan "Gagal memuat peta"
    else Berhasil Memuat Peta
        Client -> User : Menampilkan Mini-map dengan pin lokasi
    end
    
    Client -> User : Menampilkan tombol aksi ("Buka di Peta", "Edit", "Hapus")
    
    opt Subflow S-1: Membuka Lokasi di Peta Eksternal
        activate User
        User -> Client : Klik tombol "Buka di Peta"
        deactivate User
        Client -> Client : window.open(googleMapsUrl)
        Client -> User : Membuka tab baru ke aplikasi Google Maps
    end
    
    note right of Client
      **Catatan Subflow Lainnya:**
      S-2: Jika User klik "Edit",
      sistem memicu use case UC7.
      S-3: Jika User klik "Hapus",
      sistem memicu use case UC8.
    end note
    
    deactivate Client
    
    @enduml
    ```
    

# UC10: Cari Pelanggan


- Code
    
    ```jsx
    @startuml UC10_SequenceDiagram
    
    autonumber
    
    actor "User (Pelaku UMKM)" as User
    participant "Next.js\n(Client/Browser)" as Client
    
    title UC10: Cari Pelanggan
    
    User -> Client : Mengetuk search bar
    activate Client
    
    Client -> User : Menampilkan keyboard & fokuskan kursor ke input
    
    loop Selama User mengetik / mengubah kata kunci (Real-time Filter)
        activate User
        User -> Client : Mengetik/mengubah kata kunci pencarian
        deactivate User
        
        alt Kata kunci dikosongkan (E-2)
            Client -> Client : Menghapus filter pencarian pada state lokal
            Client -> User : Menampilkan kembali seluruh daftar pelanggan secara utuh
            
        else Kata kunci terisi
            Client -> Client : Memfilter array state pelanggan di memori\n(Cocokkan keyword dengan Nama/Alamat)
            
            alt Tidak Ada Hasil yang Cocok (E-1)
                Client -> User : Menampilkan empty state "Pelanggan tidak ditemukan"
                
            else Ada Hasil yang Cocok (Normal Flow)
                Client -> User : Menampilkan daftar pelanggan yang terfilter secara real-time
                
            end
        end
    end
    
    Client -> User : Menyembunyikan keyboard / Menutup search bar
    
    deactivate Client
    
    @enduml
    ```
    

# UC11: Lihat Daftar Alamat


- Code
    
    ```jsx
    @startuml UC11_SequenceDiagram
    
    autonumber
    
    actor "User (Pelaku UMKM)" as User
    participant "Next.js\n(Client/Browser)" as Client
    participant "Next.js\n(Server Action/API)" as Server
    database "Database\n(Supabase via Prisma)" as DB
    database "Browser\n(localStorage)" as LS
    
    title UC11: Lihat Daftar Alamat
    
    User -> Client : Membuka menu "Alamat Tersimpan" dari halaman Profil
    activate Client
    
    Client -> Client : Memeriksa status autentikasi\n(Login atau Tamu)
    
    alt Status Login (Fetch dari Server)
        Client -> Server : Panggil Server Action: getAddresses()
        activate Server
        Server -> DB : Prisma: findMany Addresses\n(where: userId == currentUser)
        activate DB
        
        alt Koneksi Gagal (E-2)
            DB --> Server : Error / Timeout
            deactivate DB
            Server --> Client : Return Error
            deactivate Server
            Client -> User : Menampilkan pesan error koneksi\ndan tombol "Coba Lagi"
        else Berhasil Ambil Data
            DB --> Server : Return Daftar Alamat
            deactivate DB
            Server --> Client : Return Daftar Alamat
            deactivate Server
        end
        
    else Status Tamu (Fetch dari Local)
        Client -> LS : getItem('guest_addresses')
        activate LS
        LS --> Client : Return Data JSON Alamat
        deactivate LS
    end
    
    opt Data Alamat Kosong (E-1)
        Client -> User : Menampilkan empty state "Belum ada alamat tersimpan"\n+ Tombol "Tambah Alamat Baru"
    else Data Alamat Ditemukan
        Client -> User : Menampilkan Daftar Alamat\n(Kartu: Nama Lokasi, Alamat Lengkap)\n+ Tombol "Tambah Alamat Baru"
    end
    
    note right of Client
      **Catatan Subflow:**
      S-1: Jika User klik "Tambah Alamat Baru",
      sistem memicu use case UC12.
      S-2: Jika User klik kartu alamat,
      sistem menampilkan Detail, dan jika
      diklik "Edit" memicu UC13, "Hapus" memicu UC14.
    end note
    
    deactivate Client
    
    @enduml
    ```
    

# UC12: Tambah Alamat


- Code
    
    ```jsx
    @startuml UC12_SequenceDiagram
    
    autonumber
    
    actor "User (Pelaku UMKM)" as User
    participant "Next.js\n(Client/Browser)" as Client
    participant "Next.js\n(Server Action/API)" as Server
    participant "Geocoding API\n(Nominatim/OSRM)" as GeoAPI
    database "Database\n(Supabase via Prisma)" as DB
    database "Browser\n(localStorage)" as LS
    
    title UC12: Tambah Alamat
    
    User -> Client : Menekan tombol "Tambah Alamat Baru"
    activate Client
    
    Client -> User : Menampilkan halaman Peta (React-Leaflet)
    
    User -> Client : Menentukan titik lokasi & klik "Konfirmasi Lokasi"
    
    alt Membatalkan di Peta (E-2)
        User -> Client : Klik "Batal" atau tombol kembali
        Client -> Client : Membatalkan proses
        Client -> User : Kembali ke halaman Daftar Alamat
        
    else Melanjutkan Konfirmasi Lokasi
        Client -> Client : Menangkap koordinat (lat, lng)
        
        Client -> Server : Panggil Server Action: reverseGeocode(lat, lng)
        activate Server
        Server -> GeoAPI : Request Reverse Geocoding
        activate GeoAPI
        
        alt Reverse Geocoding Gagal (E-3)
            GeoAPI --> Server : Error / No Result
            deactivate GeoAPI
            Server --> Client : Return null / empty address
            deactivate Server
            Client -> Client : Mengosongkan kolom alamat pada form
            Client -> User : Menampilkan pesan "Alamat tidak terdeteksi otomatis. Isi manual."
            
        else Reverse Geocoding Berhasil
            GeoAPI --> Server : Return Address Text
            deactivate GeoAPI
            Server --> Client : Return Address Text
            deactivate Server
        end
        
        Client -> User : Menampilkan Form Tambah Alamat\n(Autofill alamat & Mini-map)
        
        loop Subflow S-1: Ubah Lokasi (Opsional)
            User -> Client : Klik "Ubah Lokasi di Peta"
            Client -> User : Menampilkan ulang halaman Peta
            note right: User mengulang proses\npemilihan lokasi
        end
        
        User -> Client : Mengisi detail alamat (Nama, Kategori) & klik "Simpan Perubahan"
        
        alt Membatalkan Form (E-4)
            User -> Client : Klik "Batal"
            Client -> Client : Membuang data form
            Client -> User : Kembali ke halaman Daftar Alamat
            
        else Menyimpan Data
            Client -> Client : Validasi input client-side (Nama Lokasi, Alamat, Kategori)
            
            alt Data Wajib Tidak Lengkap (E-1)
                Client -> User : Menampilkan error validasi pada form
                
            else Data Valid
                Client -> Client : Memeriksa status autentikasi
                
                alt Status Login
                    Client -> Server : Panggil Server Action: createAddress(data)
                    activate Server
                    Server -> DB : Prisma: create Address\n(data + userId)
                    activate DB
                    DB --> Server : Address tersimpan
                    deactivate DB
                    Server --> Client : Return Success
                    deactivate Server
                    
                else Status Tamu
                    Client -> LS : setItem('guest_addresses', newData)
                    activate LS
                    LS --> Client : Data tersimpan
                    deactivate LS
                end
                
                Client -> User : Menampilkan notifikasi sukses\ndan redirect ke Daftar Alamat
            end
        end
    end
    
    deactivate Client
    
    @enduml
    ```
    

# UC13: Edit Alamat


- Code
    
    ```jsx
    @startuml UC13_SequenceDiagram
    
    autonumber
    
    actor "User (Pelaku UMKM)" as User
    participant "Next.js\n(Client/Browser)" as Client
    participant "Next.js\n(Server Action/API)" as Server
    participant "Geocoding API\n(Nominatim/OSRM)" as GeoAPI
    database "Database\n(Supabase via Prisma)" as DB
    database "Browser\n(localStorage)" as LS
    
    title UC13: Edit Alamat
    
    User -> Client : Memicu aksi Edit Alamat
    activate Client
    
    Client -> User : Menampilkan form Edit (pre-filled) & mini-map dengan pin lama
    
    alt Membatalkan Edit (E-4)
        activate User
        User -> Client : Klik "Batal" atau tombol kembali
        deactivate User
        Client -> Client : Membuang semua perubahan (data tetap versi lama)
        Client -> User : Kembali ke halaman sebelumnya
        
    else Melanjutkan Edit
        User -> Client : Melakukan perubahan pada data teks (Nama Lokasi, Kategori, Alamat)
        
        alt Ingin Mengubah Lokasi (Normal Flow - Bagian Peta)
            activate User
            User -> Client : Klik "Ubah Lokasi di Peta"
            deactivate User
            
            Client -> User : Menampilkan halaman Peta (UC15)
            
            alt Membatalkan di Peta (E-2)
                User -> Client : Klik "Batal" atau kembali
                Client -> Client : Menutup halaman peta
                Client -> User : Kembali ke form Edit\n(Koordinat & alamat tetap menggunakan data LAMA)
                
            else Konfirmasi Lokasi Baru
                User -> Client : Menentukan lokasi baru & klik "Konfirmasi"
                Client -> Client : Menangkap koordinat baru (lat, lng)
                
                Client -> Server : Panggil Server Action: reverseGeocode(lat, lng)
                activate Server
                Server -> GeoAPI : Request Reverse Geocoding
                activate GeoAPI
                
                alt Reverse Geocoding Gagal (E-3)
                    GeoAPI --> Server : Error / No Result
                    deactivate GeoAPI
                    Server --> Client : Return null / empty address
                    deactivate Server
                    Client -> Client : Mempertahankan alamat lama / mengosongkan kolom
                    Client -> User : Menampilkan pesan "Alamat tidak terdeteksi otomatis"
                    
                else Reverse Geocoding Berhasil
                    GeoAPI --> Server : Return Address Text
                    deactivate GeoAPI
                    Server --> Client : Return Address Text
                    deactivate Server
                end
                
                Client -> Client : Autofill alamat baru & memperbarui mini-map
            end
            
        else Tidak Mengubah Lokasi (Subflow S-1)
            Client -> Client : Lewati langkah peta\n(Koordinat & alamat tetap menggunakan data LAMA)
        end
        
        User -> Client : Klik "Simpan Perubahan"
        
        Client -> Client : Validasi input client-side (Nama Lokasi, Alamat, Kategori)
        
        alt Data Wajib Tidak Lengkap (E-1)
            Client -> User : Menampilkan error validasi pada form
            
        else Data Valid
            Client -> Client : Memeriksa status autentikasi
            
            alt Status Login
                Client -> Server : Panggil Server Action: updateAddress(id, data)
                activate Server
                Server -> DB : Prisma: update Address\n(where: id, data: newData)
                activate DB
                DB --> Server : Address terupdate
                deactivate DB
                Server --> Client : Return Success
                deactivate Server
                
            else Status Tamu
                Client -> LS : update item di 'guest_addresses'
                activate LS
                LS --> Client : Data tersimpan
                deactivate LS
            end
            
            Client -> User : Menampilkan notifikasi sukses & redirect
        end
    end
    
    deactivate Client
    
    @enduml
    ```
    

# UC14: Hapus Alamat


- Code
    
    ```jsx
    @startuml UC14_SequenceDiagram
    
    autonumber
    
    actor "User (Pelaku UMKM)" as User
    participant "Next.js\n(Client/Browser)" as Client
    participant "Next.js\n(Server Action/API)" as Server
    database "Database\n(Supabase via Prisma)" as DB
    database "Browser\n(localStorage)" as LS
    
    title UC14: Hapus Alamat
    
    User -> Client : Memicu aksi "Hapus" pada alamat
    activate Client
    
    Client -> User : Menampilkan pop-up dialog konfirmasi\n"Apakah Anda yakin ingin menghapus?"
    
    alt Klik "Batal" (E-1)
        activate User
        User -> Client : Klik "Batal"
        deactivate User
        Client -> Client : Menutup pop-up
        
    else Klik "Hapus" (Konfirmasi)
        activate User
        User -> Client : Klik "Hapus"
        deactivate User
        
        Client -> Client : Memvalidasi penggunaan alamat\n(Mengecek state rencana kunjungan aktif / draft)
        
        alt Alamat sedang dipakai di draft rencana (Subflow S-1)
            Client -> Client : Mereset Titik Awal/Akhir pada state draft rencana\n(Mengosongkan referensi alamat)
            Client -> User : Menampilkan peringatan\n"Alamat dihapus, titik rute direset"
            
        else Alamat tidak dipakai di draft rencana
            Client -> Client : Lanjutkan proses penghapusan
            
        end
        
        Client -> Client : Memeriksa status autentikasi
        
        alt Status Login
            Client -> Server : Panggil Server Action: deleteAddress(addressId)
            activate Server
            
            alt Gagal Koneksi / Server Error (E-2)
                Server --> Client : Return Error
                deactivate Server
                Client -> User : Menampilkan pesan "Gagal menghapus. Coba lagi nanti"
                
            else Proses Berhasil
                Server -> DB : Prisma: delete Address\n(where: id == addressId)
                activate DB
                DB --> Server : Address berhasil dihapus
                deactivate DB
                Server --> Client : Return Success
                deactivate Server
                
                Client -> Client : Memperbarui tampilan daftar alamat
                Client -> User : Menampilkan notifikasi sukses
            end
            
        else Status Tamu
            Client -> LS : Remove item dari array 'guest_addresses'
            activate LS
            LS --> Client : Data berhasil dihapus dari localStorage
            deactivate LS
            
            Client -> Client : Memperbarui tampilan daftar alamat
            Client -> User : Menampilkan notifikasi sukses
            
        end
    end
    
    deactivate Client
    
    @enduml
    ```
    

# UC15: Pilih Lokasi di Peta


- Code
    
    ```jsx
    @startuml UC15_SequenceDiagram
    
    autonumber
    
    actor "User (Pelaku UMKM)" as User
    participant "Next.js\n(Client/Browser)" as Client
    participant "Next.js\n(Server Action/API)" as Server
    participant "Geocoding API\n(Nominatim/OSRM)" as GeoAPI
    
    title UC15: Pilih Lokasi di Peta
    
    Client -> Client : Menerima trigger dari use case pemanggil\n(UC6, UC12, atau UC20)
    activate Client
    
    Client -> User : Menampilkan halaman Peta interaktif & search bar
    
    loop Menentukan Titik Lokasi (Iterasi pencarian/penyesuaian)
        alt Tap/Geser Pin (Normal Flow)
            activate User
            User -> Client : Mengetuk/geser pin pada peta
            deactivate User
            Client -> Client : Menangkap koordinat baru (lat, lng)
            
        else Cari Alamat via Search Bar (Subflow S-1)
            activate User
            User -> Client : Mengetik kata kunci di search bar
            deactivate User
            
            Client -> Server : Panggil Server Action: forwardGeocode(keyword)
            activate Server
            Server -> GeoAPI : Request Forward Geocoding (Search)
            activate GeoAPI
            
            GeoAPI --> Server : Return Daftar Lokasi
            deactivate GeoAPI
            Server --> Client : Return Daftar Lokasi
            deactivate Server
            
            Client -> User : Menampilkan dropdown daftar saran lokasi
            activate User
            User -> Client : Memilih salah satu lokasi
            deactivate User
            
            Client -> Client : Menggeser peta & pin ke koordinat terpilih
            
        else Input Manual Koordinat (Subflow S-2)
            activate User
            User -> Client : Memasukkan nilai Latitude & Longitude
            deactivate User
            
            Client -> Client : Memvalidasi format input koordinat
            
        end
        
        Client -> Server : Panggil Server Action: reverseGeocode(lat, lng)
        activate Server
        Server -> GeoAPI : Request Reverse Geocoding
        activate GeoAPI
        
        alt Reverse Geocoding Gagal
            GeoAPI --> Server : Error / No Result
            deactivate GeoAPI
            Server --> Client : Return null
            deactivate Server
            Client -> User : Menampilkan pesan "Alamat tidak terdeteksi"
            
        else Reverse Geocoding Berhasil
            GeoAPI --> Server : Return Address Text
            deactivate GeoAPI
            Server --> Client : Return Address Text
            deactivate Server
            Client -> User : Menampilkan teks alamat di bagian "Lokasi Terpilih"
            
        end
    
        Client -> User : Menanyakan "Lokasi sudah sesuai?"
        activate User
        User -> Client : (Jika belum, mengulang loop / menggeser pin lagi)
        deactivate User
    end
    
    User -> Client : Lokasi sudah sesuai
    
    alt Membatalkan (Klik Batal)
        activate User
        User -> Client : Klik "Batal"
        deactivate User
        Client -> Client : Menutup halaman peta tanpa mengirim data
        Client -> Client : Return null ke use case pemanggil
        
    else Mengkonfirmasi Lokasi
        activate User
        User -> Client : Klik "Konfirmasi Lokasi"
        deactivate User
        
        Client -> Client : Mengambil data koordinat & alamat teks terakhir
        Client -> Client : Return data (lat, lng, address) ke use case pemanggil
        Client -> User : Menutup halaman peta
        
    end
    
    deactivate Client
    
    @enduml
    ```
    

# UC16: Atur Konsumsi BBM (km/Liter)


- Code
    
    ```jsx
    @startuml UC16_SequenceDiagram
    
    autonumber
    
    actor "User (Pelaku UMKM)" as User
    participant "Next.js\n(Client/Browser)" as Client
    participant "Next.js\n(Server Action/API)" as Server
    database "Database\n(Supabase via Prisma)" as DB
    database "Browser\n(localStorage)" as LS
    
    title UC16: Atur Konsumsi BBM (km/Liter)
    
    User -> Client : Membuka halaman "Pengaturan Kendaraan"
    activate Client
    
    Client -> Client : Memeriksa status autentikasi
    
    alt Status Login (Fetch dari Server)
        Client -> Server : Panggil Server Action: getUserSettings()
        activate Server
        Server -> DB : Prisma: findUnique User\n(select: fuel_consumption, fuel_price, fuel_type)
        activate DB
        DB --> Server : Return Data Pengaturan
        deactivate DB
        Server --> Client : Return Data Pengaturan
        deactivate Server
        
    else Status Tamu (Fetch dari Local)
        Client -> LS : getItem('guest_vehicle_settings')
        activate LS
        LS --> Client : Return Data Pengaturan / Default Value
        deactivate LS
    end
    
    Client -> User : Menampilkan form Pengaturan Kendaraan\n(Kolom input & tombol Preset)
    
    opt Subflow S-1: Memilih Preset (Opsional)
        activate User
        User -> Client : Menekan tombol preset (misal: "Motor Matic (45 km/L)")
        deactivate User
        Client -> Client : Mengisi otomatis kolom input dengan nilai preset
    end
    
    User -> Client : Mengubah nilai input & klik "Simpan Perubahan"
    
    Client -> Client : Validasi input client-side (Nilai harus > 0)
    
    alt Validasi Gagal
        Client -> User : Menampilkan pesan error validasi
        
    else Validasi Berhasil
        Client -> Client : Memeriksa status autentikasi
        
        alt Status Login
            Client -> Server : Panggil Server Action: updateFuelConsumption(value)
            activate Server
            Server -> DB : Prisma: update User\n(data: { fuel_consumption: value })
            activate DB
            DB --> Server : Pengaturan terupdate
            deactivate DB
            Server --> Client : Return Success
            deactivate Server
            
        else Status Tamu
            Client -> LS : setItem('guest_vehicle_settings', updatedData)
            activate LS
            LS --> Client : Data tersimpan
            deactivate LS
        end
        
        Client -> Client : Memperbarui state global aplikasi\n(Memicu re-render komponen estimasi secara reaktif)
        Client -> User : Menampilkan notifikasi sukses
        
    end
    
    deactivate Client
    
    @enduml
    ```
    

# **UC17: Atur Harga BBM per Liter**


- Code
    
    ```jsx
    @startuml UC17_SequenceDiagram
    
    autonumber
    
    actor "User (Pelaku UMKM)" as User
    participant "Next.js\n(Client/Browser)" as Client
    participant "Next.js\n(Server Action/API)" as Server
    database "Database\n(Supabase via Prisma)" as DB
    database "Browser\n(localStorage)" as LS
    
    title UC17: Atur Harga BBM per Liter
    
    User -> Client : Membuka halaman "Pengaturan Kendaraan"
    activate Client
    
    Client -> Client : Memeriksa status autentikasi
    
    alt Status Login (Fetch dari Server)
        Client -> Server : Panggil Server Action: getUserSettings()
        activate Server
        Server -> DB : Prisma: findUnique User\n(select: fuel_consumption, fuel_price, fuel_type)
        activate DB
        DB --> Server : Return Data Pengaturan
        deactivate DB
        Server --> Client : Return Data Pengaturan
        deactivate Server
        
    else Status Tamu (Fetch dari Local)
        Client -> LS : getItem('guest_vehicle_settings')
        activate LS
        LS --> Client : Return Data Pengaturan / Default Value
        deactivate LS
    end
    
    Client -> User : Menampilkan form Pengaturan Kendaraan\n(Kolom harga, pilihan jenis BBM, & tombol Preset)
    
    opt Subflow S-1: Memilih Preset BBM (Opsional)
        activate User
        User -> Client : Menekan tombol preset BBM (misal: "Pertalite (Rp 10.000)")
        deactivate User
        Client -> Client : Mengisi otomatis kolom harga & memilih radio button jenis BBM
    end
    
    User -> Client : Mengubah nilai harga/memilih jenis BBM & klik "Simpan Perubahan"
    
    Client -> Client : Validasi input client-side (Harga harus > 0)
    
    alt Validasi Gagal
        Client -> User : Menampilkan pesan error validasi
        
    else Validasi Berhasil
        Client -> Client : Memeriksa status autentikasi
        
        alt Status Login
            Client -> Server : Panggil Server Action: updateFuelPrice(price, type)
            activate Server
            Server -> DB : Prisma: update User\n(data: { fuel_price: price, fuel_type: type })
            activate DB
            DB --> Server : Pengaturan terupdate
            deactivate DB
            Server --> Client : Return Success
            deactivate Server
            
        else Status Tamu
            Client -> LS : setItem('guest_vehicle_settings', updatedData)
            activate LS
            LS --> Client : Data tersimpan
            deactivate LS
        end
        
        Client -> Client : Memperbarui state global aplikasi\n(Memicu re-render komponen estimasi biaya secara reaktif)
        Client -> User : Menampilkan notifikasi sukses
        
    end
    
    deactivate Client
    
    @enduml
    ```
    

# UC18: **Lihat Profil Pengguna**


- Code
    
    ```jsx
    @startuml UC18_SequenceDiagram
    
    autonumber
    
    actor "User (Pelaku UMKM)" as User
    participant "Next.js\n(Client/Browser)" as Client
    
    title UC18: Lihat Profil Pengguna
    
    User -> Client : Membuka menu Akun/Profil
    activate Client
    
    Client -> Client : Mengambil data dari sesi Supabase Auth\n(Nama Lengkap, Email)
    
    Client -> User : Menampilkan halaman Akun/Profil\n(Nama, Email, Badge Status)
    
    Client -> User : Menampilkan daftar menu navigasi\n(Edit Profil, Pengaturan Kendaraan, Alamat Tersimpan, Keluar)
    
    note right of Client
      **Catatan Subflow:**
      Jika User memilih menu:
      - "Edit Profil" -> memicu use case UC19
      - "Pengaturan Kendaraan" -> memicu use case UC16/UC17
      - "Alamat Tersimpan" -> memicu use case UC11
      - "Keluar" -> memicu use case UC4
    end note
    
    deactivate Client
    
    @enduml
    ```
    

# UC19: Edit Profil Pengguna


- Code
    
    ```jsx
    @startuml UC19_SequenceDiagram_V4
    
    autonumber
    
    actor "User (Pelaku UMKM)" as User
    participant "Next.js\n(Client/Browser)" as Client
    participant "Next.js\n(Server Action/API)" as Server
    participant "Supabase Auth" as Auth
    database "Database\n(Supabase via Prisma)" as DB
    
    title UC19: Edit Profil Pengguna
    
    User -> Client : Memicu aksi Edit Profil
    activate Client
    
    Client -> User : Menampilkan form Edit Profil\n(Pre-filled: Nama, Email, dll)
    
    alt Membatalkan Edit (E-4)
        activate User
        User -> Client : Klik "Batal"
        deactivate User
        Client -> Client : Membuang perubahan
        Client -> User : Kembali ke halaman Profil
        
    else Melanjutkan Edit
        User -> Client : Mengubah data (Nama/Email)\ndan/atau mengisi kolom keamanan (Password)
        activate User
        User -> Client : Klik "Simpan Perubahan"
        deactivate User
        
        Client -> Client : Validasi input client-side\n(Jika ubah sandi: Sandi lama wajib diisi, konfirmasi cocok)
        
        alt Validasi Gagal
            Client -> User : Menampilkan pesan error validasi
            
        else Validasi Berhasil
            
            ' === BLOK 1: UPDATE PROFIL (NAMA/EMAIL) ===
            opt Mengubah Nama atau Email
                Client -> Server : Panggil Server Action: updateProfile(nama, email)
                activate Server
                
                opt Mengubah Email
                    Server -> Auth : updateUser({ email: newEmail })
                    activate Auth
                    Auth --> Server : Return Updated User\n(Supabase mengirim link konfirmasi)
                    deactivate Auth
                end
                
                opt Mengubah Nama
                    Server -> DB : Prisma: update User\n(data: { full_name: nama })
                    activate DB
                    DB --> Server : Profil terupdate
                    deactivate DB
                end
                
                Server --> Client : Return Success
                deactivate Server
            end
            
            ' === BLOK 2: UPDATE PASSWORD ===
            opt Mengubah Kata Sandi
                Client -> Server : Panggil Server Action: updatePassword(currentPass, newPass)
                activate Server
                
                ' Langkah keamanan: Verifikasi sandi lama terlebih dahulu
                Server -> Auth : Verifikasi sandi lama\n(Merefresh sesi keamanan)
                activate Auth
                
                alt Kata Sandi Lama Salah
                    Auth --> Server : Error: Invalid credentials
                    deactivate Auth
                    Server --> Client : Return Error
                    deactivate Server
                    Client -> User : Menampilkan error "Kata sandi saat ini salah"
                    
                else Verifikasi Berhasil
                    Auth --> Server : Sesi terautentikasi ulang
                    deactivate Auth
                    
                    Server -> Auth : updateUser({ password: newPass })
                    activate Auth
                    Auth --> Server : Password terupdate
                    deactivate Auth
                    
                    Server --> Client : Return Success
                    deactivate Server
                end
            end
            
            ' === FINALISASI ===
            Client -> Client : Memperbarui state sesi & global aplikasi
            Client -> User : Menampilkan notifikasi sukses & redirect ke Profil
            
        end
    end
    
    deactivate Client
    
    @enduml
    ```
    

# UC20: Set Titik Awal Perjalanan


- Code
    
    ```jsx
    @startuml UC20_SequenceDiagram
    
    autonumber
    
    actor "User (Pelaku UMKM)" as User
    participant "Next.js\n(Client/Browser)" as Client
    participant "Geolocation API\n(Browser)" as Geo
    participant "Next.js\n(Server Action/API)" as Server
    participant "Geocoding API\n(Nominatim/OSRM)" as GeoAPI
    database "Browser\n(localStorage)" as LS
    
    title UC20: Set Titik Awal Perjalanan
    
    User -> Client : Masuk ke Step 1 (Tentukan Titik Awal)
    activate Client
    
    Client -> User : Menampilkan halaman Tentukan Titik Awal\n(Tombol GPS, Pilih Cepat, Alamat Tersimpan)
    
    alt Gunakan GPS Saat Ini (Normal Flow)
        activate User
        User -> Client : Menekan tombol "Gunakan GPS Saat Ini"
        deactivate User
        
        Client -> Geo : navigator.geolocation.getCurrentPosition()
        activate Geo
        
        alt Izin Lokasi Ditolak / GPS Gagal (E-1)
            Geo --> Client : Error / Timeout
            deactivate Geo
            Client -> User : Menampilkan peringatan GPS tidak tersedia\nMeminta memilih manual via Alamat Tersimpan
            
        else GPS Berhasil
            Geo --> Client : Return Coordinates (lat, lng)
            deactivate Geo
            
            Client -> Server : Panggil Server Action: reverseGeocode(lat, lng)
            activate Server
            Server -> GeoAPI : Request Reverse Geocoding
            activate GeoAPI
            GeoAPI --> Server : Return Address Text
            deactivate GeoAPI
            Server --> Client : Return Address Text
            deactivate Server
            
            Client -> Client : Menetapkan koordinat GPS sebagai Titik Awal
            Client -> User : Menampilkan informasi lokasi GPS (Nama/Jalan)
            
        end
        
    else Pilih Alamat Tersimpan / Pilih Cepat (Subflow S-1 / UC21)
        activate User
        User -> Client : Menekan tombol Pilih Cepat atau Alamat Tersimpan
        deactivate User
        
        Client -> Client : Memeriksa status autentikasi
        
        alt Status Login & Data Belum Ada di State
            ' Catatan: Biasanya data alamat sudah di-load di halaman profil sebelumnya
            ' Tapi jika belum, fetch ke server
            Client -> Client : Mengambil data alamat dari state lokal/cache
        else Status Tamu
            Client -> LS : getItem('guest_addresses')
            activate LS
            LS --> Client : Return Data Alamat
            deactivate LS
        end
        
        Client -> User : Menampilkan daftar opsi alamat tersimpan
        
        activate User
        User -> Client : Memilih salah satu alamat
        deactivate User
        
        Client -> Client : Menangkap koordinat & nama alamat terpilih
        Client -> Client : Menetapkan alamat terpilih sebagai Titik Awal
        Client -> User : Menampilkan informasi lokasi alamat terpilih
        
    end
    
    User -> Client : Menekan tombol "Lanjutkan"
    activate User
    User -> Client : Klik "Lanjutkan"
    deactivate User
    
    Client -> Client : Menyimpan Titik Awal pada state sesi rencana
    Client -> User : Mengarahkan ke Step 2 (Pilih Pelanggan / UC22)
    
    deactivate Client
    
    @enduml
    ```
    

# UC21: **Pilih Alamat Tersimpan Sebagai Titik Awal**


- Code
    
    ```jsx
    @startuml UC21_SequenceDiagram
    
    autonumber
    
    actor "User (Pelaku UMKM)" as User
    participant "Next.js\n(Client/Browser)" as Client
    participant "Next.js\n(Server Action/API)" as Server
    database "Database\n(Supabase via Prisma)" as DB
    database "Browser\n(localStorage)" as LS
    
    title UC21: Pilih Alamat Tersimpan sebagai Titik Awal
    
    Client -> Client : Menerima trigger dari UC20\n(User menekan Pilih Cepat / Pilih Alamat Tersimpan)
    activate Client
    
    opt Subflow S-1: Pilih Cepat (Quick Pick)
        Client -> Client : Mengambil data alamat dari state lokal/cache\n(Mencari label "Rumah" / "Toko Utama")
        Client -> Client : Langsung menangkap koordinat & nama lokasi
        Client -> Client : Return data (lat, lng, name) ke UC20
        
    else Membuka Daftar Alamat Lengkap
        Client -> Client : Mengecek ketersediaan data alamat di state lokal/cache
    
        alt Data Belum Ada di Client (Perlu Fetch)
            Client -> Client : Memeriksa status autentikasi
            
            alt Status Login
                Client -> Server : Panggil Server Action: getAddresses()
                activate Server
                Server -> DB : Prisma: findMany Addresses\n(where: userId == currentUser)
                activate DB
                DB --> Server : Return Daftar Alamat
                deactivate DB
                Server --> Client : Return Daftar Alamat
                deactivate Server
                
            else Status Tamu
                Client -> LS : getItem('guest_addresses')
                activate LS
                LS --> Client : Return Data JSON Alamat
                deactivate LS
            end
            
        else Data Sudah Ada di Client (Dari Cache)
            Client -> Client : Menggunakan data alamat dari state lokal\n(Tidak perlu fetch ulang ke server/localStorage)
        end
    
        alt Data Alamat Kosong (E-1)
            Client -> User : Menampilkan empty state "Belum ada alamat tersimpan"\n+ Tombol "Tambah Alamat Baru"
            
            opt Subflow S-2: Menambah Alamat Baru
                activate User
                User -> Client : Menekan tombol "Tambah Alamat Baru"
                deactivate User
                
                Client -> Client : Memicu use case Tambah Alamat (UC12)
                note right: Alur UC12 dieksekusi.\nJika berhasil, sistem mendapatkan\ndata alamat baru.
                Client -> Client : Menetapkan alamat baru tersebut sebagai Titik Awal
                Client -> Client : Return data (lat, lng, name) ke UC20
            end
            
        else Data Alamat Ditemukan
            Client -> User : Menampilkan halaman daftar alamat
            
            activate User
            User -> Client : Mengetuk salah satu kartu alamat
            deactivate User
            
            Client -> Client : Memvalidasi koordinat alamat terpilih
            
            alt Koordinat Tidak Valid (E-3)
                Client -> User : Menampilkan pesan error\n"Lokasi alamat tidak valid. Silakan edit alamat."
            else Koordinat Valid
                Client -> Client : Menangkap koordinat & nama alamat terpilih
                Client -> Client : Return data (lat, lng, name) ke UC20
            end
        end
    end
    
    deactivate Client
    
    @enduml
    ```
    

# UC22:  Pilih Pelanggan untuk Dikunjungi


- Code
    
    ```jsx
    @startuml UC22_SequenceDiagram
    
    autonumber
    
    actor "User (Pelaku UMKM)" as User
    participant "Next.js\n(Client/Browser)" as Client
    participant "Next.js\n(Server Action/API)" as Server
    database "Database\n(Supabase via Prisma)" as DB
    database "Browser\n(localStorage)" as LS
    
    title UC22: Pilih Pelanggan untuk Dikunjungi
    
    User -> Client : Masuk ke Step 2 (Pilih Pelanggan)
    activate Client
    
    Client -> Client : Mengecek ketersediaan data pelanggan di state lokal/cache
    
    alt Data Belum Ada di Client (Perlu Fetch)
        Client -> Client : Memeriksa status autentikasi
        alt Status Login
            Client -> Server : Panggil Server Action: getCustomers()
            activate Server
            Server -> DB : Prisma: findMany Customers
            activate DB
            DB --> Server : Return Daftar Pelanggan
            deactivate DB
            Server --> Client : Return Daftar Pelanggan
            deactivate Server
        else Status Tamu
            Client -> LS : getItem('guest_customers')
            activate LS
            LS --> Client : Return Data JSON Pelanggan
            deactivate LS
        end
    else Data Sudah Ada di Client (Dari Cache UC5)
        Client -> Client : Menggunakan data pelanggan dari state lokal
    end
    
    alt Daftar Pelanggan Kosong (E-2)
        Client -> User : Menampilkan empty state "Belum ada pelanggan"\n+ Tombol "Tambah Pelanggan Baru"
        
        opt Subflow S-2: Menambah Pelanggan Baru dari Empty State
            activate User
            User -> Client : Menekan tombol "Tambah Pelanggan Baru"
            deactivate User
            Client -> Client : Memicu use case Tambah Pelanggan (UC6)
            note right: Alur UC6 dieksekusi.\nJika berhasil, sistem mendapatkan\ndata pelanggan baru.
            Client -> Client : Menambahkan ke daftar & auto-check pelanggan baru
        end
        
    else Daftar Pelanggan Ditemukan
        Client -> User : Menampilkan daftar pelanggan (Checkbox) & search bar
    
        loop Interaksi Pemilihan Pelanggan
            alt Mencentang/Melepas Centang (Normal Flow)
                activate User
                User -> Client : Mencentang/melepas centang pelanggan
                deactivate User
                Client -> Client : Memperbarui state pemilihan & floating bar\n(Terpilih: X Pelanggan)
                
                alt Jumlah Tercentang >= 50 (E-3)
                    Client -> Client : Menonaktifkan checkbox pelanggan lainnya
                    Client -> User : Menampilkan peringatan batas 50 titik
                else Jumlah Tercentang < 50
                    Client -> Client : Checkbox pelanggan lainnya tetap aktif
                end
                
            else Mencari Pelanggan (Subflow S-1 / UC10)
                activate User
                User -> Client : Mengetik kata kunci di search bar
                deactivate User
                Client -> Client : Memfilter daftar pelanggan di state lokal\n(Cocokkan keyword dengan Nama/Alamat)
                Client -> User : Menampilkan hasil filter secara real-time
                
            else Menambah Pelanggan Baru (Subflow S-2)
                activate User
                User -> Client : Menekan tombol "Tambah Pelanggan Baru"
                deactivate User
                Client -> Client : Memicu use case Tambah Pelanggan (UC6)
                note right: Alur UC6 dieksekusi.\nJika berhasil, sistem mendapatkan\ndata pelanggan baru.
                Client -> Client : Menambahkan ke daftar & auto-check pelanggan baru
            end
        end
        
        User -> Client : Menekan tombol "Lanjutkan" pada floating bar
        activate User
        User -> Client : Klik "Lanjutkan"
        deactivate User
        
        alt Tidak Ada Pelanggan Tercentang (E-1)
            Client -> User : Menampilkan error "Pilih minimal 1 pelanggan"
        else Ada Pelanggan Tercentang
            Client -> Client : Menyimpan daftar pelanggan terpilih ke state sesi rencana
            Client -> User : Mengarahkan ke Step 3 (Set Titik Akhir / UC23)
        end
        
    end
    
    deactivate Client
    
    @enduml
    ```
    

# UC23: Set Titik Akhir Perjalanan


- Code
    
    ```jsx
    @startuml UC23_SequenceDiagram
    
    autonumber
    
    actor "User (Pelaku UMKM)" as User
    participant "Next.js\n(Client/Browser)" as Client
    participant "Geolocation API\n(Browser)" as Geo
    participant "Next.js\n(Server Action/API)" as Server
    participant "Geocoding API\n(Nominatim/OSRM)" as GeoAPI
    
    title UC23: Set Titik Akhir Perjalanan
    
    User -> Client : Masuk ke Step 3 (Tentukan Titik Akhir)
    activate Client
    
    Client -> User : Menampilkan halaman Tentukan Titik Akhir\n(Opsi: Kembali ke Keberangkatan, GPS, Alamat Tersimpan)
    
    alt Memilih "Kembali ke Keberangkatan" (Normal Flow)
        Client -> Client : Mengambil data koordinat & nama dari state Titik Awal
        Client -> Client : Menetapkan data tersebut sebagai Titik Akhir\n(Label: SAMA DENGAN AWAL)
        
    else Memilih "Gunakan GPS Saat Ini" (Subflow S-1)
        activate User
        User -> Client : Menekan tombol "Gunakan GPS Saat Ini"
        deactivate User
        
        Client -> Geo : navigator.geolocation.getCurrentPosition()
        activate Geo
        
        alt Izin Lokasi Ditolak / GPS Gagal (E-1)
            Geo --> Client : Error / Timeout
            deactivate Geo
            Client -> User : Menampilkan peringatan GPS tidak tersedia\nMeminta memilih manual via Alamat Tersimpan
            
        else GPS Berhasil
            Geo --> Client : Return Coordinates (lat, lng)
            deactivate Geo
            
            Client -> Server : Panggil Server Action: reverseGeocode(lat, lng)
            activate Server
            Server -> GeoAPI : Request Reverse Geocoding
            activate GeoAPI
            GeoAPI --> Server : Return Address Text
            deactivate GeoAPI
            Server --> Client : Return Address Text
            deactivate Server
            
            Client -> Client : Menetapkan koordinat GPS sebagai Titik Akhir
            Client -> User : Menampilkan informasi lokasi GPS
            
        end
        
    else Memilih "Pilih dari Alamat Tersimpan" (Subflow S-2 / UC21)
        activate User
        User -> Client : Menekan tombol "Pilih dari Alamat Tersimpan"
        deactivate User
        
        Client -> Client : Memuat daftar alamat tersimpan\n(Logika pengambilan data sama seperti UC21)
        Client -> User : Menampilkan daftar alamat
        
        activate User
        User -> Client : Memilih salah satu alamat
        deactivate User
        
        Client -> Client : Menetapkan alamat terpilih sebagai Titik Akhir
        Client -> User : Menampilkan informasi lokasi alamat terpilih
        
    end
    
    User -> Client : Menekan tombol "Lanjut"
    activate User
    User -> Client : Klik "Lanjut"
    deactivate User
    
    Client -> Client : Menyimpan Titik Akhir pada state sesi rencana
    Client -> User : Mengarahkan ke Step 4 (Konfirmasi Rencana / UC25)
    
    deactivate Client
    
    @enduml
    ```
    

# UC24: Ubah Titik Akhir Perjalanan


- Code
    
    ```jsx
    @startuml UC24_SequenceDiagram
    
    autonumber
    
    actor "User (Pelaku UMKM)" as User
    participant "Next.js\n(Client/Browser)" as Client
    participant "Geolocation API\n(Browser)" as Geo
    participant "Next.js\n(Server Action/API)" as Server
    participant "Geocoding API\n(Nominatim/OSRM)" as GeoAPI
    
    title UC24: Ubah Titik Akhir Perjalanan
    
    User -> Client : Menekan area/kartu Titik Akhir di halaman Konfirmasi (UC25)
    activate Client
    
    Client -> User : Menampilkan halaman "Ubah Titik Akhir"
    
    alt Membatalkan Perubahan (E-1)
        activate User
        User -> Client : Klik "Batal" atau tombol kembali
        deactivate User
        Client -> Client : Membatalkan proses perubahan
        Client -> Client : Kembali ke halaman Konfirmasi (UC25)\ntanpa mengubah data Titik Akhir
        
    else Melanjutkan Ubah Titik Akhir
        User -> Client : Memilih metode penentuan Titik Akhir baru
        
        alt Memilih "Kembali ke Keberangkatan"
            Client -> Client : Mengambil data koordinat & nama dari state Titik Awal
            Client -> Client : Memperbarui state Titik Akhir dengan data Titik Awal
            
        else Memilih "Gunakan GPS Saat Ini" (Subflow S-1)
            activate User
            User -> Client : Menekan tombol "Gunakan GPS Saat Ini"
            deactivate User
            
            Client -> Geo : navigator.geolocation.getCurrentPosition()
            activate Geo
            
            alt Izin Lokasi Ditolak / GPS Gagal (E-2)
                Geo --> Client : Error / Timeout
                deactivate Geo
                Client -> User : Menampilkan peringatan GPS tidak tersedia
                
            else GPS Berhasil
                Geo --> Client : Return Coordinates (lat, lng)
                deactivate Geo
                
                Client -> Server : Panggil Server Action: reverseGeocode(lat, lng)
                activate Server
                Server -> GeoAPI : Request Reverse Geocoding
                activate GeoAPI
                GeoAPI --> Server : Return Address Text
                deactivate GeoAPI
                Server --> Client : Return Address Text
                deactivate Server
                
                Client -> Client : Memperbarui state Titik Akhir dengan koordinat GPS
                
            end
            
        else Memilih "Pilih dari Alamat Tersimpan" (Subflow S-2 / UC21)
            activate User
            User -> Client : Menekan tombol "Pilih dari Alamat Tersimpan"
            deactivate User
            
            Client -> Client : Memuat daftar alamat tersimpan\n(Logika pengambilan data sama seperti UC21)
            Client -> User : Menampilkan daftar alamat
            
            activate User
            User -> Client : Memilih salah satu alamat
            deactivate User
            
            Client -> Client : Memperbarui state Titik Akhir dengan alamat terpilih
            
        end
        
        User -> Client : Menekan tombol "Lanjut"
        activate User
        User -> Client : Klik "Lanjut"
        deactivate User
        
        Client -> Client : Reassign state Titik Akhir pada sesi rencana\n(Menimpa data titik akhir lama dengan yang baru)
        Client -> User : Menutup halaman & kembali ke Konfirmasi (UC25)\ndengan Titik Akhir yang diperbarui
        
    end
    
    deactivate Client
    
    @enduml
    ```
    

# UC25: Konfirmasi Rencana


- Code
    
    ```jsx
    @startuml UC25_SequenceDiagram
    
    autonumber
    
    actor "User (Pelaku UMKM)" as User
    participant "Next.js\n(Client/Browser)" as Client
    
    title UC25: Konfirmasi Rencana Kunjungan
    
    User -> Client : Masuk ke Step 4 (Konfirmasi Rencana)
    activate Client
    
    Client -> Client : Mengambil data draft rencana dari state lokal\n(Titik Awal, Daftar Pelanggan, Titik Akhir)
    Client -> User : Menampilkan halaman Konfirmasi Rencana\n(Ringkasan Rute & Tombol "Optimasi Rute")
    
    loop Melakukan Revisi Data (Opsional)
        alt Subflow S-1: Revisi Titik Awal
            activate User
            User -> Client : Menekan area kartu Titik Awal
            deactivate User
            Client -> Client : Memicu use case Set Titik Awal (UC20)
            note right: Jika sukses, state Titik Awal diperbarui.\nHalaman Konfirmasi re-render otomatis.
            
        else Subflow S-2: Revisi Daftar Pelanggan
            activate User
            User -> Client : Menekan area Daftar Kunjungan / Tombol Tambah
            deactivate User
            Client -> Client : Memicu use case Pilih Pelanggan (UC22)
            note right: Jika sukses, state Daftar Pelanggan diperbarui.\nHalaman Konfirmasi re-render otomatis.
            
        else Subflow S-3: Revisi Titik Akhir
            activate User
            User -> Client : Menekan area kartu Titik Akhir
            deactivate User
            Client -> Client : Memicu use case Ubah Titik Akhir (UC24)
            note right: Jika sukses, state Titik Akhir diperbarui.\nHalaman Konfirmasi re-render otomatis.
            
        else Tidak Ada Revisi / Siap Optimasi
            Client -> Client : Lewati blok revisi
            
        end
    end
    
    User -> Client : Menekan tombol "Optimasi Rute"
    activate User
    User -> Client : Klik "Optimasi Rute"
    deactivate User
    
    Client -> Client : Memvalidasi kelengkapan data draft
    
    alt Data Wajib Tidak Lengkap (E-1)
        Client -> User : Menonaktifkan tombol Optimasi & menampilkan error\n(Pastikan Titik Awal, Pelanggan, & Titik Akhir terisi)
        
    else Data Lengkap
        Client -> Client : Mempersiapkan payload data rencana\n(Mengumpulkan koordinat dari state)
        Client -> Client : Memicu use case Optimasi Rute / ACO (UC26)
        
    end
    
    deactivate Client
    
    @enduml
    ```
    

# UC26: Optimasi Rute (ACO)


- Code
    
    ```jsx
    @startuml UC26_SequenceDiagram
    
    autonumber
    
    actor "User (Pelaku UMKM)" as User
    participant "Next.js\n(Client/Browser)" as Client
    participant "Next.js\n(Server Action/API)" as Server
    participant "Self-Hosted OSRM\n(Docker)" as OSRM
    
    title UC26: Optimasi Rute (ACO)
    
    Client -> Client : Menerima trigger dari UC25\n(Tombol "Optimasi Rute" ditekan)
    activate Client
    
    Client -> User : Menampilkan loading state\n("Sedang mengoptimasi rute...")
    
    Client -> Server : Panggil Server Action: optimizeRoute(payload)
    activate Server
    note right of Client: Payload berisi: daftar koordinat\n(titik awal, pelanggan, titik akhir),\npengaturan kendaraan (konsumsi & harga BBM).
    
    Server -> OSRM : Request Distance & Duration Matrix\n(Array of Coordinates)
    activate OSRM
    
    alt OSRM Gagal / Timeout (Fallback S-1)
        OSRM --> Server : Error / Timeout
        deactivate OSRM
        Server -> Server : Menghitung Matriks Jarak Haversine\n(Fallback ke garis lurus)
    else OSRM Berhasil
        OSRM --> Server : Return Distance & Duration Matrix
        deactivate OSRM
    end
    
    Server -> Server : Menginisialisasi parameter ACO\n(Jumlah semut, iterasi, evaporation rate, dll)
    
    loop Proses Iterasi ACO (1 .. Iterasi Maksimal)
        Server -> Server : Simulasi semut, hitung probabilitas transisi,\nperbarui jejak feromon, catat rute terpendek
    end
    
    Server -> Server : Mengekstrak rute dengan jarak terpendek
    
    alt Rute Tidak Valid / Proses Gagal (E-1)
        Server --> Client : Return Error (Gagal memproses optimasi)
        deactivate Server
        Client -> Client : Menghapus loading state
        Client -> User : Menampilkan pesan error "Gagal memproses optimasi rute"
        
    else Rute Valid (Berhasil)
        Server -> Server : Menghitung estimasi total (Jarak, Waktu, BBM, Biaya)\nMenggunakan data matriks & pengaturan kendaraan
        Server --> Client : Return Optimal Route Data\n(Urutan kunjungan, estimasi jarak/waktu/biaya)
        deactivate Server
        
        Client -> Client : Menghapus loading state
        Client -> Client : Memicu use case Lihat Hasil Rute Optimal (UC28)
        
    end
    
    deactivate Client
    
    @enduml
    ```
    

# UC27: Ambil Matrik Jarak Real dari OSRM


- Code
    
    ```jsx
    @startuml UC27_SequenceDiagram
    
    autonumber
    
    participant "Next.js\n(Server Action/API)" as Server
    participant "Self-Hosted OSRM\n(Docker)" as OSRM
    
    title UC27: Ambil Matriks Jarak Real dari OSRM
    
    note over Server: Dipicu oleh eksekusi use case UC26\n(Optimasi Rute / ACO)
    
    Server -> Server : Menerima daftar koordinat dari proses ACO\n(Gabungan Titik Awal, Pelanggan, Titik Akhir)
    Server -> Server : Menggabungkan koordinat menjadi array berurutan
    Server -> Server : Memformat parameter URL OSRM Table API
    
    Server -> OSRM : HTTP GET Request\n(/table/v1/driving/...)
    activate OSRM
    
    alt Koneksi Gagal / Timeout (E-1)
        OSRM --> Server : Error / No Response
        deactivate OSRM
        Server --> Server : Return Error ke UC26\n(Memicu Fallback Haversine S-1)
        
    else Koneksi Berhasil
        OSRM --> Server : Return JSON Matrix (Distance & Duration)
        deactivate OSRM
        
        Server -> Server : Memvalidasi data matriks
        
        alt Terdapat nilai null/infinity (E-2)
            Server --> Server : Return Error ke UC26\n(Lokasi tidak terjangkau jalan raya)
            
        else Matriks Valid
            Server -> Server : Mengekstrak data matriks jarak (meter)\ndan durasi (detik)
            Server --> Server : Return Data Matriks ke UC26\n(Untuk diproses oleh Algoritma ACO)
            
        end
    end
    
    @enduml
    ```
    

# UC28: Lihat Hasil Rute Optimal


- Code
    
    ```jsx
    @startuml UC28_SequenceDiagram
    
    autonumber
    
    actor "User (Pelaku UMKM)" as User
    participant "Next.js\n(Client/Browser)" as Client
    
    title UC28: Lihat Hasil Rute Optimal
    
    Client -> Client : Menerima data hasil optimasi dari UC26\n(Urutan rute, koordinat, estimasi)
    activate Client
    
    Client -> User : Mengarahkan ke halaman Hasil Rute Optimal (Step 5)
    
    alt Data Rute Tidak Valid / Kosong (E-2)
        Client -> User : Menampilkan halaman error state\n"Gagal menemukan rute optimal"
        
    else Data Rute Valid
        Client -> Client : Merender komponen Peta (React-Leaflet)
        
        alt Gagal Memuat Tile/Peta (E-1)
            Client -> User : Menampilkan pesan "Gagal memuat peta"\nHanya menampilkan teks koordinat latitude & longitude
        else Berhasil Memuat Peta
            Client -> Client : Menggambar garis rute (Polyline) di peta\nMenambahkan marker bernomor sesuai urutan ACO
            Client -> User : Menampilkan visualisasi peta
        end
        
        Client -> User : Menampilkan panel Detail Perjalanan\n(Daftar urutan kunjungan & jarak antar titik)
        
        Client -> Client : Memicu use case Lihat Estimasi (UC29)
        
        note right of Client
          Estimasi dihitung ulang secara reaktif
          dari state global (jarak & pengaturan BBM)
        end note
        
        Client -> User : Menampilkan ringkasan estimasi (Jarak, Waktu, BBM, Biaya)\ndan tombol aksi
        
        opt Subflow S-1: Membuka Navigasi Eksternal
            activate User
            User -> Client : Menekan tombol "Buka di Google Maps"
            deactivate User
            Client -> Client : Memicu use case Buka Rute di Google Maps (UC30)
        end
        
    end
    
    deactivate Client
    
    @enduml
    ```
    

# UC29: Lihat Estimasi Jarak, Waktu, BBM


- Code
    
    ```jsx
    @startuml UC29_SequenceDiagram
    
    autonumber
    
    actor "User (Pelaku UMKM)" as User
    participant "Next.js\n(Client/Browser)" as Client
    
    title UC29: Lihat Estimasi: Jarak, Waktu, BBM
    
    Client -> Client : Menerima trigger dari UC28\n(Mounting komponen Estimasi)
    activate Client
    
    Client -> Client : Mengambil data dari state lokal\n(Total Jarak, Total Durasi dari hasil ACO)
    Client -> Client : Mengambil pengaturan kendaraan dari state lokal\n(Konsumsi BBM, Harga BBM)
    
    alt Pengaturan Kendaraan Kosong (E-1)
        Client -> Client : Menggunakan nilai default\n(Misal: Motor Matic 45km/L, Pertalite Rp10.000)
    else Pengaturan Kendaraan Ada
        Client -> Client : Menggunakan nilai dari state lokal
    end
    
    Client -> Client : Menghitung Estimasi BBM\n(Total Jarak / Konsumsi BBM)
    Client -> Client : Menghitung Estimasi Biaya Operasional\n(Estimasi BBM * Harga BBM)
    Client -> Client : Memformat tampilan estimasi\n(Jarak km, Waktu jam/mnt, Biaya Rp)
    
    Client -> User : Menampilkan panel Estimasi\n(Jarak, Waktu, BBM, Biaya, Tombol Ubah Kendaraan)
    
    opt Subflow S-1: Mengubah Pengaturan Kendaraan dari Halaman Hasil
        activate User
        User -> Client : Menekan tombol "Ubah Kendaraan"
        deactivate User
        
        Client -> Client : Memicu use case Atur Kendaraan (UC16/UC17)
        
        note right of Client
          Jika User mengubah nilai dan menyimpan,
          state global (konsumsi/harga BBM) terupdate.
          Komponen estimasi secara reaktif
          mengeksekusi ulang perhitungan
          tanpa perlu request ke server.
        end note
        
        Client -> Client : Menghitung ulang Estimasi BBM & Biaya\n(Membaca state pengaturan terbaru)
        Client -> User : Memperbarui tampilan panel Estimasi secara real-time
        
    end
    
    deactivate Client
    
    @enduml
    ```
    

# UC30: Buka Rute di Google Maps


- Code
    
    ```jsx
    @startuml UC30_SequenceDiagram
    
    autonumber
    
    actor "User (Pelaku UMKM)" as User
    participant "Next.js\n(Client/Browser)" as Client
    
    title UC30: Buka Rute di Google Maps
    
    User -> Client : Menekan tombol "Buka di Google Maps"
    activate Client
    
    Client -> User : Menampilkan pop-up modal informasi navigasi\n(Batas 10 titik per rute Google Maps)
    
    alt Membatalkan (E-1)
        activate User
        User -> Client : Klik "Batal"
        deactivate User
        Client -> Client : Menutup modal
        
    else Melanjutkan Navigasi
        Client -> Client : Memvalidasi jumlah titik kunjungan (waypoints)
        
        alt Jumlah titik <= 10 (Normal Flow)
            Client -> Client : Memformat URL Google Maps Directions\n(Semua titik dimasukkan)
            
        else Jumlah titik > 10 (Subflow S-1: Auto-Split)
            Client -> Client : Mengambil 10 titik pertama\nMenambahkan titik akhir sementara ke-11
            Client -> Client : Memformat URL Google Maps Directions\n(Maks 10 waypoints)
            Client -> User : Menampilkan peringatan "Batas 10 Titik per Rute"
            
        end
        
        activate User
        User -> Client : Memilih aksi (Navigasi / Salin Link)
        deactivate User
        
        alt Klik "Mulai Navigasi Sekarang"
            Client -> Client : window.open(url, '_blank')
            Client -> User : Membuka aplikasi/tab Google Maps
            
        else Klik "Salin Link" (Subflow S-2)
            Client -> Client : navigator.clipboard.writeText(url)
            Client -> User : Menampilkan notifikasi "Link berhasil disalin"
            
        end
        
    end
    
    deactivate Client
    
    @enduml
    ```
    

# UC31: Lihat Riwayat Rencana Kunjungan


- Code
    
    ```jsx
    @startuml UC31_SequenceDiagram
    
    autonumber
    
    actor "User (Pelaku UMKM)" as User
    participant "Next.js\n(Client/Browser)" as Client
    participant "Next.js\n(Server Action/API)" as Server
    database "Database\n(Supabase via Prisma)" as DB
    database "Browser\n(localStorage)" as LS
    
    title UC31: Lihat Riwayat Rencana Kunjungan
    
    User -> Client : Menekan tab "Riwayat"
    activate Client
    
    Client -> Client : Memeriksa status autentikasi
    
    alt Status Login
        Client -> Server : Panggil Server Action: getVisitHistory()
        activate Server
        Server -> DB : Prisma: findMany VisitPlan\n(where: userId, orderBy: createdAt desc)
        activate DB
        
        alt Gagal Koneksi (E-2)
            DB --> Server : Error / Timeout
            deactivate DB
            Server --> Client : Return Error
            deactivate Server
            Client -> User : Menampilkan pesan error koneksi\ndan tombol "Coba Lagi"
            
        else Berhasil Ambil Data
            DB --> Server : Return Daftar Riwayat
            deactivate DB
            Server --> Client : Return Daftar Riwayat
            deactivate Server
        end
        
    else Status Tamu
        Client -> LS : getItem('guest_history')
        activate LS
        LS --> Client : Return Data JSON Riwayat
        deactivate LS
    end
    
    alt Data Riwayat Kosong (E-1)
        Client -> User : Menampilkan halaman empty state\n"Belum ada riwayat"
        
    else Data Riwayat Ditemukan
        Client -> Client : Mengelompokkan data berdasarkan tanggal
        Client -> User : Menampilkan Daftar Riwayat\n(Search bar, Kartu Riwayat dikelompokkan per tanggal)
        
    end
    
    note right of Client
      **Catatan Subflow:**
      S-1: Jika User mengetuk kartu riwayat,
      sistem memicu use case Lihat Detail (UC32).
      S-2: Jika User mengetik di search bar,
      sistem memfilter daftar di state lokal.
      S-3: Jika User menghapus,
      sistem memicu use case Hapus Riwayat (UC33).
    end note
    
    deactivate Client
    
    @enduml
    ```
    

# UC32: Lihat Detail Rencana dari Riwayat


- Code
    
    ```jsx
    @startuml UC32_SequenceDiagram
    
    autonumber
    
    actor "User (Pelaku UMKM)" as User
    participant "Next.js\n(Client/Browser)" as Client
    participant "Next.js\n(Server Action/API)" as Server
    database "Database\n(Supabase via Prisma)" as DB
    database "Browser\n(localStorage)" as LS
    
    title UC32: Lihat Detail Rencana dari Riwayat
    
    User -> Client : Mengetuk kartu riwayat pada halaman Riwayat (UC31)
    activate Client
    
    Client -> Client : Mengecek ketersediaan data detail di state lokal/cache
    
    alt Data Detail Belum Ada di Client (Perlu Fetch)
        Client -> Client : Memeriksa status autentikasi
        
        alt Status Login
            Client -> Server : Panggil Server Action: getVisitPlanById(planId)
            activate Server
            Server -> DB : Prisma: findUnique VisitPlan\n(include: PlanItems)
            activate DB
            
            alt Data Tidak Ditemukan (E-1)
                DB --> Server : Return null
                deactivate DB
                Server --> Client : Return Not Found
                deactivate Server
                Client -> User : Menampilkan pesan "Data tidak ditemukan"
                Client -> Client : Mengarahkan kembali ke halaman Daftar Riwayat
                
            else Data Ditemukan
                DB --> Server : Return Data VisitPlan + PlanItems
                deactivate DB
                Server --> Client : Return Data Detail
                deactivate Server
            end
            
        else Status Tamu
            Client -> LS : getItem('guest_history') & find by id
            activate LS
            LS --> Client : Return Data Detail
            deactivate LS
        end
        
    else Data Detail Sudah Ada di Client (Dari Cache UC31)
        Client -> Client : Menggunakan data dari state lokal
    end
    
    Client -> Client : Memproses data PlanItems\n(Mengecek status customer_id)
    
    alt Terdapat customer_id bernilai NULL (E-2: Data Ghost)
        Client -> Client : Menampilkan label "[Pelanggan Dihapus]"\nmenggunakan teks snapshot_name
    else Semua customer_id valid / terhubung
        Client -> Client : Menampilkan nama pelanggan normal
    end
    
    Client -> User : Menampilkan halaman Detail Rencana\n(Header Tanggal/ID, Ringkasan Estimasi, Daftar Kunjungan)
    
    opt Subflow S-1: Membuka Navigasi Eksternal
        activate User
        User -> Client : Menekan tombol "Buka di Google Maps"
        deactivate User
        Client -> Client : Memicu use case Buka Rute di Google Maps (UC30)
    end
    
    deactivate Client
    
    @enduml
    ```
    

# UC33: Hapus Rencana Lampau


- Code
    
    ```jsx
    @startuml UC33_SequenceDiagram
    
    autonumber
    
    actor "User (Pelaku UMKM)" as User
    participant "Next.js\n(Client/Browser)" as Client
    participant "Next.js\n(Server Action/API)" as Server
    database "Database\n(Supabase via Prisma)" as DB
    database "Browser\n(localStorage)" as LS
    
    title UC33: Hapus Rencana Lampau
    
    User -> Client : Memicu aksi "Hapus" pada kartu riwayat
    activate Client
    
    Client -> User : Menampilkan pop-up dialog konfirmasi\n"Apakah Anda yakin ingin menghapus?"
    
    alt Klik "Batal" (Subflow S-1)
        activate User
        User -> Client : Klik "Batal"
        deactivate User
        Client -> Client : Menutup pop-up
        
    else Klik "Hapus" (Konfirmasi)
        activate User
        User -> Client : Klik "Hapus"
        deactivate User
        
        Client -> Client : Memeriksa status autentikasi
        
        alt Status Login
            Client -> Server : Panggil Server Action: deleteVisitPlan(planId)
            activate Server
            
            alt Gagal Koneksi / Server Error (E-1)
                Server -> DB : Prisma: delete VisitPlan
                activate DB
                DB --> Server : Error / Timeout
                deactivate DB
                Server --> Client : Return Error
                deactivate Server
                Client -> User : Menampilkan pesan "Gagal menghapus. Coba lagi nanti"
                
            else Proses Berhasil
                Server -> DB : Prisma: delete VisitPlan\n(where: id == planId)
                activate DB
                note right of DB: Prisma secara otomatis melakukan\nCascade Delete pada tabel PlanItem\nkarena relasi onDelete: Cascade
                DB --> Server : Riwayat berhasil dihapus
                deactivate DB
                Server --> Client : Return Success
                deactivate Server
                
                Client -> Client : Memperbarui tampilan daftar riwayat\n(Menghilangkan kartu yang dihapus)
                Client -> User : Menampilkan notifikasi sukses
            end
            
        else Status Tamu
            Client -> LS : Remove item dari array 'guest_history'
            activate LS
            LS --> Client : Data berhasil dihapus dari localStorage
            deactivate LS
            
            Client -> Client : Memperbarui tampilan daftar riwayat
            Client -> User : Menampilkan notifikasi sukses
            
        end
    end
    
    deactivate Client
    
    @enduml
    ```
