```jsx
@startuml UseCaseDiagram
left to right direction
skinparam packageStyle rectangle
skinparam actorStyle awesome

actor "User\n(Pelaku UMKM)" as User

rectangle "Aplikasi Pengoptimal Rute UMKM Home Service" {

  package "Manajemen Akses/Autentikasi" {
    usecase "Gunakan sebagai Tamu\n(Guest Mode)" as UC1
    usecase "Register Akun" as UC2
    usecase "Login" as UC3
    usecase "Logout" as UC4
  }

  package "Manajemen Pelanggan" {
    usecase "Lihat Daftar\nPelanggan" as UC5
    usecase "Tambah Pelanggan" as UC6
    usecase "Edit Pelanggan" as UC7
    usecase "Hapus Pelanggan" as UC8
    usecase "Lihat Detail\nPelanggan" as UC9
    usecase "Cari Pelanggan" as UC10
  }

  package "Manajemen Alamat" {
    usecase "Lihat Daftar\nAlamat" as UC11
    usecase "Tambah Alamat" as UC12
    usecase "Edit Alamat" as UC13
    usecase "Hapus Alamat" as UC14
  }

  package "Layanan Lokasi" {
    usecase "Pilih Lokasi di Peta" as UC15
  }

  package "Pengaturan Kendaraan" {
    usecase "Atur Konsumsi BBM\n(km/Liter)" as UC16
    usecase "Atur Harga BBM\nper Liter" as UC17
  }

  package "Manajemen Profil" {
    usecase "Lihat Profil\nPengguna" as UC18
    usecase "Edit Profil\nPengguna" as UC19
  }

  package "Perencanaan & Optimasi Rute" {
    usecase "Set Titik Awal\nPerjalanan\n(GPS/Pilih di Peta)" as UC20
    usecase "Pilih Alamat Tersimpan\nsebagai Titik Awal" as UC21
    usecase "Pilih Pelanggan\nuntuk Dikunjungi" as UC22
    usecase "Set Titik Akhir\nPerjalanan" as UC23
    usecase "Ubah Titik Akhir\nPerjalanan" as UC24
    usecase "Konfirmasi Rencana\nKunjungan" as UC25
    usecase "Optimasi Rute\n(ACO)" as UC26 <<system>>
    usecase "Ambil Matriks Jarak\nReal dari OSRM" as UC27 <<system>>
    usecase "Lihat Hasil Rute\nOptimal" as UC28
    usecase "Lihat Estimasi:\nJarak, Waktu, BBM" as UC29
    usecase "Buka Rute di\nGoogle Maps" as UC30
  }

  package "Riwayat" {
    usecase "Lihat Riwayat\nRencana Kunjungan" as UC31
    usecase "Lihat Detail Rencana\ndari Riwayat" as UC32
    usecase "Hapus Rencana\nLampau" as UC33
  }
}

' Asosiasi Utama Aktor
User --> UC1
User --> UC2
User --> UC3
User --> UC4
User --> UC5
User --> UC9
User --> UC11
User --> UC18
User --> UC19
User --> UC20
User --> UC22
User --> UC23
User --> UC25
User --> UC28
User --> UC31
User --> UC32
User --> UC33

' Relasi Pelanggan
UC5 <.. UC10 : <<extend>>
UC5 <.. UC6 : <<extend>>
UC5 <.. UC9 : <<extend>>
UC5 <.. UC7 : <<extend>>
UC5 <.. UC8 : <<extend>>
UC9 <.. UC7 : <<extend>>
UC9 <.. UC8 : <<extend>>
UC6 ..> UC15 : <<include>>
UC7 ..> UC15 : <<include>>

' Relasi Alamat
UC11 <.. UC12 : <<extend>>
UC11 <.. UC13 : <<extend>>
UC11 <.. UC14 : <<extend>>
UC12 ..> UC15 : <<include>>
UC13 ..> UC15 : <<include>>

' Relasi Profil (Baru ditambahkan)
UC18 <.. UC19 : <<extend>>
UC18 <.. UC16 : <<extend>>
UC18 <.. UC17 : <<extend>>
UC18 <.. UC11 : <<extend>>
UC18 <.. UC4 : <<extend>>

' Relasi Perencanaan Rute
UC20 <.. UC21 : <<extend>>
UC22 <.. UC6 : <<extend>>
UC22 <.. UC10 : <<extend>>
UC25 <.. UC24 : <<extend>>
UC25 ..> UC26 : <<include>>
UC26 ..> UC27 : <<include>>
UC28 ..> UC29 : <<include>>
UC28 <.. UC30 : <<extend>>
UC29 <.. UC16 : <<extend>>
UC29 <.. UC17 : <<extend>>

' Relasi Riwayat
UC32 <.. UC30 : <<extend>>

note as N1
  Guest (UC1): data hanya
  disimpan di browser
  (localStorage)
end note

note as N2
  Login (UC3): data persisten
  tersimpan di server DB
end note

UC1 .[#red]. N1
UC3 .[#blue]. N2

@enduml
```
