# Panduan Deployment RuteKunjungan

> **Status per September 2026**
>
> Dokumentasi ini mencatat proses deployment yang benar-benar digunakan pada proyek **RuteKunjungan**, mulai dari pengelolaan domain di Domainesia, pemindahan DNS ke Cloudflare, deployment OSRM pada Tencent Cloud, Cloudflare Tunnel, konfigurasi email Supabase melalui Brevo, hingga deployment aplikasi Next.js ke Vercel.
>
> Beberapa bagian Vercel masih berstatus **belum dilakukan** dan ditandai secara eksplisit.

---

# 1. Arsitektur Sistem Production

Arsitektur deployment yang digunakan adalah sebagai berikut:

| Komponen             | Layanan                      | Fungsi                                                |
| -------------------- | ---------------------------- | ----------------------------------------------------- |
| Domain registrar     | **Domainesia**               | Tempat domain `rutekunjungan.com` diregistrasikan     |
| DNS & reverse proxy  | **Cloudflare**               | Mengelola DNS, Cloudflare Tunnel, dan endpoint OSRM   |
| Frontend + API + ACO | **Vercel Hobby**             | Menjalankan aplikasi Next.js dan algoritma ACO        |
| Database + Auth      | **Supabase**                 | PostgreSQL, authentication, dan RLS                   |
| Routing engine       | **OSRM**                     | Menghitung jarak dan rute perjalanan                  |
| VM OSRM              | **Tencent Cloud Lighthouse** | Menjalankan Docker OSRM                               |
| Tunnel OSRM          | **Cloudflare Tunnel**        | Mengakses OSRM tanpa membuka port 5000 ke Internet    |
| Geocoding            | **Nominatim Public API**     | Konversi alamat menjadi koordinat                     |
| Transactional email  | **Brevo SMTP**               | Mengirim email authentication Supabase                |
| Source code          | **GitHub**                   | Repository aplikasi yang kemudian di-import ke Vercel |

Arsitektur final:

```text
                          ┌────────────────────┐
                          │      Browser       │
                          └─────────┬──────────┘
                                    │
                                    │ HTTPS
                                    ▼
                          ┌────────────────────┐
                          │       Vercel       │
                          │ Next.js + API      │
                          │       + ACO        │
                          └──────┬──────┬──────┘
                                 │      │
                                 │      │
                    ┌────────────┘      └─────────────────┐
                    │                                     │
                    ▼                                     ▼
             ┌───────────────┐                 osrm.rutekunjungan.com
             │   Supabase    │                            │
             │ DB + Auth     │                            ▼
             └──────┬────────┘                    ┌──────────────┐
                    │                             │  Cloudflare  │
                    │                             │    Tunnel    │
                    │                             └──────┬───────┘
                    │                                    │
                    │                                    ▼
                    │                            ┌───────────────┐
                    │                            │  Tencent VM   │
                    │                            │  cloudflared  │
                    │                            │       ↓       │
                    │                            │  Docker OSRM  │
                    │                            └───────────────┘
                    │
                    │ Authentication email
                    ▼
             ┌───────────────┐
             │     Brevo     │
             │     SMTP      │
             └──────┬────────┘
                    │
                    ▼
                 User Inbox
```

---

# 2. Domain: Domainesia → Cloudflare

## 2.1 Domain Registrar

Domain utama proyek:

```text
rutekunjungan.com
```

diregistrasikan melalui:

```text
Domainesia
```

Domainesia tetap digunakan sebagai **registrar domain**, sedangkan pengelolaan DNS dipindahkan ke Cloudflare.

Artinya:

```text
Domainesia
    │
    │ kepemilikan / registrasi domain
    ▼
rutekunjungan.com
    │
    │ Nameserver diarahkan ke Cloudflare
    ▼
Cloudflare DNS
```

Domain **tidak dipindahkan registrar** ke Cloudflare.

Yang dipindahkan hanya pengelolaan **nameserver/DNS**.

---

## 2.2 Menambahkan Domain ke Cloudflare

Domain ditambahkan ke Cloudflare melalui dashboard Cloudflare.

Langkah:

```text
Cloudflare Dashboard
→ Add a domain
→ rutekunjungan.com
```

Cloudflare kemudian memberikan dua nameserver khusus untuk domain tersebut.

Contoh format:

```text
xxxxx.ns.cloudflare.com
yyyyy.ns.cloudflare.com
```

> Gunakan nameserver yang diberikan langsung oleh Cloudflare untuk akun/domain yang bersangkutan.

---

## 2.3 Mengubah Nameserver di Domainesia

Masuk ke panel Domainesia dan buka pengaturan domain:

```text
Domainesia
→ Domain
→ rutekunjungan.com
→ Nameserver
```

Nameserver bawaan Domainesia diganti dengan dua nameserver yang diberikan Cloudflare.

Konsepnya:

```text
SEBELUM

rutekunjungan.com
      ↓
Nameserver Domainesia
      ↓
DNS Domainesia
```

menjadi:

```text
SESUDAH

rutekunjungan.com
      ↓
Nameserver Cloudflare
      ↓
Cloudflare DNS
```

Setelah nameserver disimpan, diperlukan waktu propagasi DNS hingga Cloudflare mendeteksi domain sebagai:

```text
Active
```

---

## 2.4 Cloudflare Menjadi DNS Authority

Setelah proses nameserver selesai, seluruh record DNS proyek dikelola melalui:

```text
Cloudflare
→ DNS
→ Records
```

Mulai tahap ini, perubahan DNS tidak lagi dilakukan melalui DNS manager Domainesia.

Domainesia tetap memiliki fungsi sebagai:

```text
Registrar / pemilik registrasi domain
```

sedangkan Cloudflare menjadi:

```text
Authoritative DNS provider
```

---

# 3. DNS Record yang Digunakan

DNS Cloudflare saat ini digunakan untuk beberapa layanan berbeda.

Contoh struktur:

```text
rutekunjungan.com
│
├── osrm.rutekunjungan.com
│      ↓
│   Cloudflare Tunnel
│      ↓
│   Tencent VM
│      ↓
│   OSRM
│
├── Brevo Verification TXT
│
├── DKIM 1
│
├── DKIM 2
│
├── DMARC
│
└── [akan ditambahkan]
       rutekunjungan.com
       ↓
       Vercel
```

Dengan demikian satu domain dapat digunakan untuk beberapa layanan tanpa saling mengganggu.

---

# 4. Tencent Cloud Lighthouse

## 4.1 Spesifikasi VM

VM yang digunakan:

```text
Tencent Cloud Lighthouse Starter
```

Spesifikasi:

| Resource  |                   Nilai |
| --------- | ----------------------: |
| CPU       |                  2 vCPU |
| RAM       |                    2 GB |
| Storage   |               40 GB SSD |
| Transfer  |            512 GB/bulan |
| Bandwidth |          hingga 20 Mbps |
| Region    |                 Jakarta |
| OS        | Ubuntu 26.04 LTS x86_64 |
| Expiry    |       15 September 2027 |

VM hanya digunakan untuk:

```text
OSRM
+
cloudflared
```

Aplikasi Next.js **tidak dijalankan pada VM**.

---

# 5. SSH ke Tencent VM

## 5.1 User Default

User Ubuntu:

```text
ubuntu
```

Awalnya login dapat dilakukan menggunakan password Linux yang dikonfigurasi dari Tencent.

---

## 5.2 Membuat SSH Key dari Laptop

SSH key dibuat pada WSL/Linux lokal.

Contoh nama key:

```text
~/.ssh/rutekunjungan_osrm
```

Public key:

```text
~/.ssh/rutekunjungan_osrm.pub
```

Public key kemudian dikirim ke VM:

```bash
ssh-copy-id -i ~/.ssh/rutekunjungan_osrm.pub ubuntu@IP_VM
```

Perintah tersebut menambahkan public key ke:

```text
/home/ubuntu/.ssh/authorized_keys
```

di server.

Private key tetap tersimpan pada laptop.

---

## 5.3 SSH Config

Untuk mempermudah koneksi, dibuat konfigurasi SSH lokal:

```text
~/.ssh/config
```

Contoh:

```sshconfig
Host rutekunjungan-osrm
    HostName IP_VM
    User ubuntu
    IdentityFile ~/.ssh/rutekunjungan_osrm
```

Permission konfigurasi:

```bash
chmod 600 ~/.ssh/config
```

Setelah itu koneksi dapat dilakukan dengan:

```bash
ssh rutekunjungan-osrm
```

tanpa harus menulis IP, username, dan lokasi private key setiap kali.

---

# 6. Instalasi Docker

Masuk ke VM:

```bash
ssh rutekunjungan-osrm
```

Update package:

```bash
sudo apt-get update
```

Install dependency:

```bash
sudo apt-get install -y ca-certificates curl
```

Siapkan directory key:

```bash
sudo install -m 0755 -d /etc/apt/keyrings
```

Tambahkan Docker GPG key:

```bash
curl -fsSL https://download.docker.com/linux/ubuntu/gpg \
  | sudo gpg --dearmor \
  -o /etc/apt/keyrings/docker.gpg
```

Permission:

```bash
sudo chmod a+r /etc/apt/keyrings/docker.gpg
```

Tambahkan Docker repository:

```bash
echo \
"deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] \
https://download.docker.com/linux/ubuntu \
$(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
| sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
```

Update:

```bash
sudo apt-get update
```

Install Docker:

```bash
sudo apt-get install -y \
  docker-ce \
  docker-ce-cli \
  containerd.io \
  docker-compose-plugin
```

Tambahkan user ke group Docker:

```bash
sudo usermod -aG docker $USER
```

Logout:

```bash
exit
```

Login kembali:

```bash
ssh rutekunjungan-osrm
```

Hal ini diperlukan karena membership group baru diterapkan pada session login baru.

---

## 6.1 Verifikasi Docker

```bash
docker --version
```

```bash
docker compose version
```

Kemudian:

```bash
docker run --rm hello-world
```

`--rm` berarti container test otomatis dihapus setelah proses selesai.

---

# 7. Persiapan Data OSRM

## 7.1 Preprocessing di Laptop

Data Jabodetabek telah dipreprocess terlebih dahulu pada laptop.

Directory:

```text
osrm-data/
```

Isi antara lain:

```text
jabodetabek.osrm.cell_metrics
jabodetabek.osrm.cells
jabodetabek.osrm.cnbg
jabodetabek.osrm.cnbg_to_ebg
jabodetabek.osrm.datasource_names
jabodetabek.osrm.ebg
jabodetabek.osrm.ebg_nodes
jabodetabek.osrm.edges
jabodetabek.osrm.enw
jabodetabek.osrm.fileIndex
jabodetabek.osrm.geometry
jabodetabek.osrm.icd
jabodetabek.osrm.mldgr
jabodetabek.osrm.names
jabodetabek.osrm.nbg_nodes
jabodetabek.osrm.partition
...
```

Ukuran total:

```text
~682 MB
```

---

## 7.2 Kenapa Preprocessing Tidak Dilakukan di VM

Laptop dan VM sama-sama menggunakan:

```text
x86_64
```

sehingga hasil preprocessing dapat dipindahkan langsung ke VM.

Preprocessing tidak dilakukan ulang di VM karena membutuhkan resource lebih besar dibanding hanya menjalankan:

```text
osrm-routed
```

Pengukuran sebelumnya menunjukkan runtime OSRM hanya menggunakan sekitar:

```text
~350 MB RAM
```

sehingga aman untuk VM dengan RAM 2 GB.

---

# 8. Upload Data OSRM ke Tencent

Buat directory di VM:

```bash
ssh rutekunjungan-osrm \
  'mkdir -p /home/ubuntu/osrm-data'
```

Dari laptop:

```bash
rsync -avP \
  --exclude='*.osm.pbf' \
  osrm-data/ \
  rutekunjungan-osrm:/home/ubuntu/osrm-data/
```

File `.osm.pbf` tidak dikirim karena tidak diperlukan oleh `osrm-routed` ketika preprocessing sudah selesai.

File PBF hanya dibutuhkan jika ingin melakukan preprocessing ulang.

---

## 8.1 Verifikasi File

Masuk ke VM:

```bash
ssh rutekunjungan-osrm
```

Cek:

```bash
ls -lh ~/osrm-data/jabodetabek.osrm*
```

Pastikan seluruh file OSRM tersedia.

---

# 9. Menjalankan Docker OSRM

Image yang digunakan:

```text
ghcr.io/project-osrm/osrm-backend
```

Image dipin menggunakan digest tertentu:

```text
sha256:a7091038e39a73659767f34ef2d389909b42ea80b09bd2bdca482dce2991cbad
```

Versi OSRM:

```text
v26.7.3
```

Container dijalankan:

```bash
docker run -d \
  --name rutekunjungan-osrm \
  --restart unless-stopped \
  -p 5000:5000 \
  -v /home/ubuntu/osrm-data:/data \
  ghcr.io/project-osrm/osrm-backend@sha256:a7091038e39a73659767f34ef2d389909b42ea80b09bd2bdca482dce2991cbad \
  osrm-routed \
  --algorithm mld \
  /data/jabodetabek.osrm
```

---

## 9.1 Arti Volume Docker

Bagian:

```text
-v /home/ubuntu/osrm-data:/data
```

berarti:

```text
Folder VM:
  /home/ubuntu/osrm-data

        ↓ mounted ke

Folder container:
  /data
```

Dengan demikian image OSRM menyediakan **software routing engine**, sedangkan data peta berasal dari file yang ada pada VM.

---

# 10. MLD dan ACO

OSRM dijalankan dengan:

```text
--algorithm mld
```

MLD dan ACO memiliki fungsi berbeda.

```text
MLD
→ algoritma internal OSRM
→ menghitung rute/jarak antar titik
```

sedangkan:

```text
ACO
→ algoritma optimasi aplikasi
→ menentukan urutan kunjungan terbaik
```

Alur:

```text
Daftar lokasi
     ↓
OSRM / MLD
     ↓
Matriks jarak & waktu
     ↓
ACO
     ↓
Urutan kunjungan optimal
```

Dengan demikian penggunaan MLD tidak menggantikan ACO.

---

# 11. Verifikasi OSRM di VM

Cek container:

```bash
docker ps
```

Cek log:

```bash
docker logs -f rutekunjungan-osrm
```

Expected:

```text
running and waiting for requests
```

Tekan:

```text
Ctrl+C
```

untuk keluar dari log.

Container tetap berjalan.

---

## 11.1 Test Lokal

```bash
curl \
"http://127.0.0.1:5000/route/v1/driving/106.8272,-6.1754;106.8026,-6.2187?overview=false"
```

Expected:

```json
{
  "code": "Ok"
}
```

---

# 12. Cloudflare Tunnel

Awalnya OSRM diuji dengan membuka port:

```text
TCP 5000
```

ke Internet.

Setelah dipastikan bekerja, konfigurasi diganti menggunakan **Cloudflare Tunnel** agar port OSRM tidak perlu terbuka secara publik.

---

## 12.1 Konsep Cloudflare Tunnel

Tanpa tunnel:

```text
Internet
   ↓
Public IP Tencent :5000
   ↓
OSRM
```

Dengan tunnel:

```text
Internet
   ↓
Cloudflare
   ↓
Cloudflare Tunnel
   ↓
cloudflared
   ↓
localhost:5000
   ↓
OSRM
```

Program:

```text
cloudflared
```

berjalan di Tencent VM.

`cloudflared` membuat **koneksi outbound** dari VM ke Cloudflare.

Artinya Cloudflare tidak perlu membuat koneksi inbound langsung ke:

```text
IP_VM:5000
```

---

# 13. Membuat Cloudflare Tunnel

Dashboard:

```text
Cloudflare
→ Networking
→ Tunnels
→ Create Tunnel
```

Nama tunnel:

```text
rutekunjungan-osrm
```

Environment:

```text
Operating System: Debian
Architecture: 64-bit
```

Ubuntu menggunakan ecosystem Debian sehingga pilihan Debian digunakan.

Cloudflare kemudian menghasilkan perintah install dan token tunnel.

Perintah yang diberikan oleh dashboard dijalankan di Tencent VM.

> Tunnel token merupakan secret dan tidak boleh disimpan di GitHub atau dokumentasi publik.

Setelah berhasil:

```text
Tunnel status: Healthy
```

---

# 14. Published Application OSRM

Tunnel dikonfigurasi dengan:

```text
Subdomain:
osrm

Domain:
rutekunjungan.com

Full hostname:
osrm.rutekunjungan.com

Service URL:
http://localhost:5000
```

Sehingga:

```text
https://osrm.rutekunjungan.com
```

diteruskan ke:

```text
http://localhost:5000
```

pada VM.

---

# 15. Firewall Tencent Setelah Tunnel

Setelah Cloudflare Tunnel berhasil diuji, akses langsung ke port 5000 ditutup.

Konfigurasi firewall:

| Protocol | Port | Policy       | Fungsi             |
| -------- | ---: | ------------ | ------------------ |
| TCP      |   22 | Allow        | SSH                |
| TCP      |   80 | Reject       | Tidak digunakan    |
| TCP      | 5000 | Tidak dibuka | OSRM tidak exposed |
| ICMP     |  ALL | Allow        | Ping               |

Jadi request OSRM tidak lagi menggunakan:

```text
http://IP_VM:5000
```

melainkan:

```text
https://osrm.rutekunjungan.com
```

---

# 16. Verifikasi Cloudflare Tunnel

Dari laptop:

```bash
curl \
"https://osrm.rutekunjungan.com/route/v1/driving/106.8272,-6.1754;106.8026,-6.2187?overview=false"
```

Expected:

```text
"code":"Ok"
```

Sedangkan:

```bash
curl --connect-timeout 5 \
"http://IP_VM:5000/route/v1/driving/106.8272,-6.1754;106.8026,-6.2187?overview=false"
```

seharusnya gagal.

Artinya:

```text
Public IP :5000    CLOSED
Cloudflare Tunnel  WORKING
```

---

# 17. Supabase

Supabase digunakan untuk:

```text
PostgreSQL
Authentication
Row Level Security
Session
Password recovery
```

Schema, data, authentication, dan RLS sudah dikonfigurasi sebelum deployment production.

---

# 18. Brevo Transactional Email

SMTP bawaan Supabase memiliki rate limit yang terlalu kecil untuk penggunaan aplikasi.

Karena itu authentication email dipindahkan ke:

```text
Brevo SMTP
```

---

# 19. Autentikasi Domain Brevo

Domain yang digunakan:

```text
rutekunjungan.com
```

Brevo memberikan empat DNS record utama.

---

## 19.1 Brevo Verification Code

Type:

```text
TXT
```

Name:

```text
@
```

Content:

```text
brevo-code:...
```

Record ini membuktikan bahwa pengguna memiliki kontrol terhadap domain.

---

## 19.2 DKIM 1

Type:

```text
CNAME
```

Name:

```text
brevo1._domainkey
```

Target:

```text
b1.rutekunjungan-com.dkim.brevo.com
```

Cloudflare proxy:

```text
DNS only
```

---

## 19.3 DKIM 2

Type:

```text
CNAME
```

Name:

```text
brevo2._domainkey
```

Target:

```text
b2.rutekunjungan-com.dkim.brevo.com
```

Cloudflare proxy:

```text
DNS only
```

---

## 19.4 DMARC

Type:

```text
TXT
```

Name:

```text
_dmarc
```

Value mengikuti record DMARC yang diberikan Brevo.

DMARC digunakan untuk membantu melindungi domain terhadap email spoofing.

---

## 19.5 Status Domain

Setelah verifikasi:

```text
rutekunjungan.com
```

berstatus:

```text
Authenticated
```

Branded subdomain tidak digunakan karena tidak dibutuhkan untuk authentication email pada proyek ini.

---

# 20. Sender Brevo

Sender:

```text
Name:
Rute Kunjungan

Email:
no-reply@rutekunjungan.com
```

Email user akan terlihat sebagai:

```text
Rute Kunjungan <no-reply@rutekunjungan.com>
```

---

# 21. SMTP Key Brevo

SMTP key dibuat:

```text
Name:
Supabase RuteKunjungan

Variant:
Standard

Expiry:
No expiration
```

Secret SMTP key disimpan pada password manager dan tidak disimpan pada source code.

SMTP server:

```text
smtp-relay.brevo.com
```

Port:

```text
587
```

Authentication:

```text
Username → Brevo SMTP Login
Password → Brevo SMTP Key
```

---

# 22. Supabase Custom SMTP

Menu:

```text
Supabase
→ Authentication
→ Emails
→ SMTP Settings
```

Custom SMTP:

```text
Enabled
```

Konfigurasi:

```text
Sender email:
no-reply@rutekunjungan.com

Sender name:
Rute Kunjungan

Host:
smtp-relay.brevo.com

Port:
587

Username:
Brevo SMTP Login

Password:
Brevo SMTP Key

Minimum interval per user:
60 seconds
```

---

# 23. Supabase Auth Rate Limit

Custom SMTP tidak menghilangkan rate limit Supabase.

Rate limit saat ini:

```text
30 authentication emails / hour / project
```

Minimum interval:

```text
60 seconds / user
```

Artinya terdapat dua lapisan limit:

```text
User
 ↓
Supabase Auth
 ↓
30 email/jam/project
 ↓
Brevo SMTP
 ↓
Brevo daily quota
 ↓
Inbox
```

---

# 24. Test Password Recovery

Password recovery telah diuji.

Email berhasil diterima sebagai:

```text
Rute Kunjungan <no-reply@rutekunjungan.com>
```

Subject:

```text
Reset your password
```

Dengan demikian jalur:

```text
Supabase Auth
     ↓
Brevo SMTP
     ↓
Internet
     ↓
User Inbox
```

sudah terverifikasi.

---

# 25. Supabase Production URL

Bagian ini dilakukan **setelah Vercel dan domain production aktif**.

Menu:

```text
Authentication
→ URL Configuration
```

Site URL:

```text
https://rutekunjungan.com
```

Redirect URL:

```text
https://rutekunjungan.com/auth/callback
https://rutekunjungan.com/auth/callback/recovery
```

URL harus disesuaikan dengan route authentication aktual pada aplikasi.

---

# 26. Supabase Database Connection

Untuk Vercel serverless digunakan transaction pooler.

```text
DATABASE_URL
→ Supabase Transaction Pooler
→ Port 6543
```

Untuk Prisma migration:

```text
DIRECT_URL
→ Direct PostgreSQL connection
→ Port 5432
```

Secret tidak boleh disimpan pada repository.

---

# 27. Environment Variables Production

Environment variable yang dibutuhkan Vercel:

```env
DATABASE_URL=
DIRECT_URL=

NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

OSRM_BASE_URL=https://osrm.rutekunjungan.com

NOMINATIM_BASE_URL=https://nominatim.openstreetmap.org
NOMINATIM_CONTACT_EMAIL=
```

Penting:

```text
DATABASE_URL
DIRECT_URL
SUPABASE_SERVICE_ROLE_KEY
```

merupakan secret.

Jangan menambahkan prefix:

```text
NEXT_PUBLIC_
```

pada secret tersebut.

---

# 28. Perubahan Penting OSRM_BASE_URL

Konfigurasi lama:

```env
OSRM_BASE_URL=http://IP_VM:5000
```

tidak lagi digunakan.

Konfigurasi production:

```env
OSRM_BASE_URL=https://osrm.rutekunjungan.com
```

Dengan demikian Vercel tidak perlu mengetahui public IP Tencent.

---

# 29. Deployment Next.js ke Vercel

> **Status: belum dilakukan**

Sebelum deployment, jalankan:

```bash
pnpm lint
```

```bash
pnpm typecheck
```

```bash
pnpm test
```

```bash
pnpm build
```

---

# 30. Push ke GitHub

Cek perubahan:

```bash
git status
```

Commit:

```bash
git add -A
git commit -m "chore: prepare production deployment"
git push origin main
```

Pastikan file berikut masuk `.gitignore`:

```text
.env
.env.local
.env.production.local
```

---

# 31. Import Project ke Vercel

Buka:

```text
Vercel
→ Add New
→ Project
→ Import Git Repository
```

Framework:

```text
Next.js
```

Node.js version mengikuti versi yang kompatibel dan telah diuji pada project.

Apabila project menggunakan Node.js 24:

```text
24.x
```

---

# 32. Prisma pada Vercel

Karena Prisma Client perlu digenerate sebelum build:

```bash
pnpm prisma generate && pnpm build
```

digunakan sebagai build command apabila belum terdapat lifecycle script lain yang melakukan `prisma generate`.

---

# 33. Prisma Migration Production

Jalankan:

```bash
pnpm prisma migrate deploy
```

untuk menerapkan migration terhadap database production.

---

# 34. Initial Vercel Deployment

Deployment pertama sebaiknya diuji menggunakan domain sementara:

```text
*.vercel.app
```

Test:

```text
Login
Signup
Logout
Database
Password recovery
Nominatim
OSRM
ACO optimization
Map
```

Jika seluruh fungsi berjalan, domain utama baru dihubungkan.

---

# 35. Cloudflare → Vercel

Setelah deployment Vercel berhasil:

```text
Vercel
→ Project
→ Settings
→ Domains
```

Tambahkan:

```text
rutekunjungan.com
```

dan jika digunakan:

```text
www.rutekunjungan.com
```

Vercel akan memberikan DNS record yang diperlukan.

Record tersebut kemudian ditambahkan pada:

```text
Cloudflare
→ DNS
→ Records
```

Gunakan nilai DNS yang diberikan langsung oleh Vercel dashboard pada saat konfigurasi.

---

# 36. Pemisahan Domain App dan OSRM

Setelah selesai:

```text
rutekunjungan.com
```

mengarah ke:

```text
Vercel
```

sedangkan:

```text
osrm.rutekunjungan.com
```

tetap mengarah ke:

```text
Cloudflare Tunnel
→ Tencent VM
→ OSRM
```

Diagram:

```text
rutekunjungan.com
        ↓
    Cloudflare DNS
        ↓
      Vercel


osrm.rutekunjungan.com
        ↓
    Cloudflare
        ↓
 Cloudflare Tunnel
        ↓
   Tencent VM
        ↓
      OSRM
```

Record OSRM tidak boleh dihapus ketika domain utama diarahkan ke Vercel.

---

# 37. Final End-to-End Flow

## Routing

```text
Browser
   ↓
Next.js / Vercel
   ↓
Server-side API
   ↓
https://osrm.rutekunjungan.com
   ↓
Cloudflare
   ↓
Cloudflare Tunnel
   ↓
cloudflared
   ↓
localhost:5000
   ↓
OSRM
   ↓
Distance / duration matrix
   ↓
ACO
   ↓
Optimal route
   ↓
Browser
```

---

## Authentication Email

```text
Browser
   ↓
Next.js
   ↓
Supabase Auth
   ↓
Brevo SMTP
   ↓
User Inbox
```

---

## Database

```text
Next.js / Vercel
       ↓
Supabase PostgreSQL
       ↓
RLS
       ↓
Application data
```

---

# 38. Production Verification

## OSRM Public Endpoint

```bash
curl \
"https://osrm.rutekunjungan.com/route/v1/driving/106.8272,-6.1754;106.8026,-6.2187?overview=false"
```

Expected:

```text
"code":"Ok"
```

---

## OSRM Direct IP

Direct port:

```text
IP_VM:5000
```

harus tidak dapat diakses dari Internet.

Contoh:

```bash
nc -vz -w 5 IP_VM 5000
```

Expected:

```text
connection failed / timeout
```

---

## HTTP Port Tencent

Port:

```text
80
```

dikonfigurasi:

```text
Reject
```

Test:

```bash
nc -vz -w 5 IP_VM 80
```

harus gagal.

---

## SSH

Port:

```text
22
```

tetap terbuka.

Login:

```bash
ssh rutekunjungan-osrm
```

---

# 39. Application Verification

Setelah Vercel production aktif:

```text
https://rutekunjungan.com
```

uji:

```text
Signup
Login
Logout
Forgot Password
Reset Password
CRUD data
Geocoding
Routing
ACO Optimization
Map rendering
Responsive UI
```

---

# 40. Responsive Test

Minimal viewport:

```text
390px
```

untuk mobile.

Dan:

```text
1920px
```

untuk desktop.

---

# 41. Logging dan Monitoring

## Vercel

```text
Vercel Logs
```

digunakan untuk Next.js dan API route.

---

## Supabase

```text
Supabase Logs
```

digunakan untuk database dan authentication.

---

## Brevo

```text
Transactional Logs
```

digunakan untuk memeriksa status email.

---

## Tencent

```text
Tencent Lighthouse Monitoring
```

digunakan untuk CPU, RAM, disk, dan network.

---

## OSRM

```bash
docker logs rutekunjungan-osrm
```

---

## Cloudflare

```text
Networking
→ Tunnels
```

Tunnel seharusnya:

```text
Healthy
```

---

# 42. Command Operasional Penting

## SSH

```bash
ssh rutekunjungan-osrm
```

---

## Cek Container

```bash
docker ps
```

---

## Cek Log OSRM

```bash
docker logs -f rutekunjungan-osrm
```

---

## Restart OSRM

```bash
docker restart rutekunjungan-osrm
```

---

## Test OSRM Lokal

```bash
curl \
"http://127.0.0.1:5000/route/v1/driving/106.8272,-6.1754;106.8026,-6.2187?overview=false"
```

---

## Test OSRM Production

```bash
curl \
"https://osrm.rutekunjungan.com/route/v1/driving/106.8272,-6.1754;106.8026,-6.2187?overview=false"
```

---

## Upload Ulang Data OSRM

Dari laptop:

```bash
rsync -avP \
  --exclude='*.osm.pbf' \
  osrm-data/ \
  rutekunjungan-osrm:/home/ubuntu/osrm-data/
```

---

## Prisma Migration

```bash
pnpm prisma migrate deploy
```

---

## Production Build

```bash
pnpm prisma generate && pnpm build
```

---

# 43. Status Implementasi Deployment

```text
[x] Domain dibeli/dikelola melalui Domainesia

[x] Domain ditambahkan ke Cloudflare

[x] Nameserver Domainesia diarahkan ke Cloudflare

[x] Cloudflare menjadi authoritative DNS provider

[x] Tencent Lighthouse VM dibuat

[x] Ubuntu 26.04 LTS berjalan

[x] SSH password awal dikonfigurasi

[x] SSH key lokal dibuat

[x] SSH public key dipasang pada VM

[x] SSH alias rutekunjungan-osrm dibuat

[x] Docker di-install

[x] Docker hello-world berhasil

[x] OSRM Jabodetabek dipreprocess pada laptop

[x] Data OSRM di-upload ke Tencent VM

[x] Docker OSRM v26.7.3 dijalankan

[x] OSRM lokal berhasil diuji

[x] OSRM direct public port diuji

[x] Cloudflare Tunnel dibuat

[x] cloudflared dipasang pada Tencent VM

[x] Tunnel berstatus Healthy

[x] osrm.rutekunjungan.com dibuat

[x] OSRM berhasil diakses melalui HTTPS Cloudflare

[x] Port publik 5000 ditutup

[x] Port HTTP 80 di-Reject

[x] SSH port 22 tetap tersedia

[x] Brevo account dibuat

[x] rutekunjungan.com ditambahkan ke Brevo

[x] Brevo verification TXT dipasang

[x] DKIM 1 dipasang

[x] DKIM 2 dipasang

[x] DMARC dipasang

[x] Domain Brevo berstatus Authenticated

[x] Sender no-reply@rutekunjungan.com dibuat

[x] Brevo SMTP key dibuat

[x] Supabase Custom SMTP diaktifkan

[x] Brevo SMTP terhubung ke Supabase

[x] Password recovery email berhasil dikirim

[x] Sender email tampil sebagai Rute Kunjungan

[ ] Final code push ke GitHub

[ ] Vercel project dibuat

[ ] GitHub repository di-import ke Vercel

[ ] Environment variables production dimasukkan

[ ] Prisma production migration diverifikasi

[ ] Initial Vercel deployment

[ ] Vercel *.vercel.app diuji

[ ] rutekunjungan.com diarahkan ke Vercel

[ ] www.rutekunjungan.com dikonfigurasi jika dibutuhkan

[ ] Supabase Site URL diubah ke production

[ ] Supabase Redirect URLs production ditambahkan

[ ] Signup production diuji

[ ] Login production diuji

[ ] Password recovery production diuji

[ ] OSRM + ACO production diuji

[ ] Final responsive test

[ ] Final end-to-end verification
```

---

# 44. Ringkasan Arsitektur Akhir

```text
DOMAIN REGISTRAR
Domainesia
     │
     │ Nameserver
     ▼
CLOUDFLARE
     │
     ├──────────────────────────────────────────────┐
     │                                              │
     │ rutekunjungan.com                            │ osrm.rutekunjungan.com
     ▼                                              ▼
VERCEL                                       CLOUDFLARE TUNNEL
Next.js                                             │
Frontend                                            ▼
API                                         cloudflared
ACO                                                 │
     │                                              ▼
     │                                         Tencent VM
     │                                              │
     │                                              ▼
     │                                          Docker OSRM
     │
     ├───────────────────────┐
     │                       │
     ▼                       ▼
SUPABASE                  NOMINATIM
DB + Auth                 Geocoding
     │
     │ Auth Email
     ▼
BREVO SMTP
     │
     ▼
USER INBOX
```

Dokumentasi ini mencerminkan kondisi deployment proyek **RuteKunjungan** yang benar-benar digunakan, termasuk perubahan dari akses OSRM melalui public IP menjadi **Cloudflare Tunnel**, penggunaan **Brevo sebagai SMTP Supabase**, serta pemindahan DNS domain dari **Domainesia ke Cloudflare**.

---

# 45. Branch Preview & Deployment Guardrails

> **Ditambahkan September 2026.** Bagian ini menjelaskan alur kerja deployment berbasis branch preview menggunakan `vercel.json`, hook pre-push, dan skrip `pnpm deployer:dev`.

## 45.1 `vercel.json` — `git.deploymentEnabled`

Vercel membaca `vercel.json` untuk menentukan branch mana yang di-build dan di-deploy. Konfigurasi yang dipakai:

```json
{
  "git": {
    "deploymentEnabled": {
      "**": false,
      "main": true,
      "dev-1": true,
      "dev-2": true
    }
  }
}
```

Artinya:

- Hanya `main`, `dev-1`, dan `dev-2` yang di-build dan di-deploy.
- Semua branch lain (pola `**`) di-skip, sehingga push ke branch fitur tidak memicu preview otomatis.

Presedensi aturan bersifat **OR**: jika sebuah branch cocok dengan beberapa aturan dan minimal satu aturan bernilai `true`, maka deployment terjadi. Sebagai contoh, `dev-1` cocok dengan pola `**` (bernilai `false`) sekaligus aturan `"dev-1": true`; karena ada satu nilai `true`, `dev-1` tetap di-deploy.

## 45.2 Fungsi `dev-1` dan `dev-2`

`dev-1` dan `dev-2` adalah **branch preview sekali pakai (ephemeral)** yang dipakai **bergantian** oleh 2 orang (owner + 1 collaborator).

Keduanya:

- Boleh ditimpa bebas (di-force-push) karena sifatnya sementara.
- Dipakai untuk melihat hasil build/deploy sebelum kode masuk `main`.
- Tidak boleh dianggap sebagai source of truth.

## 45.3 LARANGAN: Jangan Merge `dev-1`/`dev-2` ke `main`

**JANGAN** merge `dev-1` atau `dev-2` balik ke `main`.

Alasannya: history kedua branch tersebut menyimpang karena terus-menerus di-force-push. Merging branch yang di-force-push akan membawa history yang kacau ke `main`.

Kode masuk `main` **HANYA** lewat Pull Request dari branch fitur. Alur yang benar:

```text
branch fitur → push (tanpa preview otomatis) → PR → merge ke main
```

## 45.4 Alur Kerja Baru

1. Buat branch fitur (mis. `feat/...`).
2. Push branch fitur. Karena `vercel.json` men-skip semua branch selain `main`/`dev-1`/`dev-2`, **tidak ada preview otomatis**.
3. Jika butuh preview, jalankan `pnpm deployer:dev` lalu pilih `dev-1` atau `dev-2`. Skrip ini akan menampilkan info branch target, meminta konfirmasi, lalu melakukan push (force-push jika branch target sudah ada).
4. Setelah preview selesai diuji, buka Pull Request dari branch fitur ke `main`.

## 45.5 Hook Pre-push

Saat `git push` dijalankan, hook pre-push otomatis menjalankan:

```bash
pnpm lint && pnpm typecheck && pnpm test
```

Jika salah satu gagal, push dibatalkan.

Escape hatch untuk kondisi mendesak:

```bash
git push --no-verify
```

## 45.6 Catatan Status Check GitHub dari Vercel

Status check GitHub dari Vercel tetap diposting walau deployment di-skip. Dengan demikian PR tidak akan macet menunggu status check yang tidak pernah selesai.
