# TECH STACK

Tech stack berikut dipilih untuk memastikan konsistensi, kompatibilitas, dan efisiensi dalam pengembangan aplikasi.

1. Bahasa Pemrograman dan Paradigma Pengembangan
   - TypeScript: Digunakan sebagai bahasa pemrograman utama pada seluruh lapisan aplikasi. Pemilihan TypeScript didasarkan pada karakteristik _type safety_ yang ketat, yang secara efektif meminimalkan potensi terjadinya _error_ dan _bug_ pada aplikasi.

   - Paradigma Fungsional dan Prosedural: Implementasi logika algoritma _Ant Colony Optimization_ (ACO) dan manipulasi data di dalam sistem dirancang menggunakan pendekatan fungsional dan prosedural. Struktur kode dibangun melalui modularitas fungsi-fungsi komputasi yang bersih ( _pure functions_ ) guna menjamin eksekusi algoritma yang deterministik, lebih ringan, serta mudah dilacak alur eksekusinya tanpa beban _overhead_ memori dari struktur objek yang kompleks.

2. Kerangka Kerja ( _Framework_ ) dan Antarmuka Pengguna
   - Next.js 16 ( _App Router_ ): Dipilih sebagai kerangka kerja ( _framework_ arsitektur perangkat lunak untuk mengintegrasikan kebutuhan _front-end_ (antarmuka) dan _back-end_ (API routes) dalam satu lingkungan kerja tunggal ( _monorepo_ ). Penggunaan App Router memaksimalkan efisiensi pengiriman data melalui optimalisasi _Server Components_ .

   - Tailwind CSS dan shadcn/ui: Digunakan sebagai komponen perancangan tata letak visual dan gaya antarmuka. Kombinasi ini dipilih untuk mempercepat proses konstruksi kode antarmuka tanpa
     harus menyusun komponen dasar dari nol, sekaligus memastikan fleksibilitas penuh dalam modifikasi desain yang responsif terhadap perangkat seluler ( _mobile-friendly_ ).

3. Komponen Pemetaan dan Mesin Rute ( _Mapping_ & _Routing Engine_ )
   - React-Leaflet (OpenStreetMap Tiles): Berperan sebagai pustaka ( _library_ ) komponen pemetaan interaktif pada sisi klien. Pustaka ini digunakan untuk memvisualisasikan data geografis dan rute hasil optimasi tanpa ketergantungan pada pustaka peta komersial yang berbayar.

   - _Self-Hosted Open Source Routing Machine_ (OSRM) via Docker: Digunakan sebagai mesin utama untuk menyediakan matriks jarak tempuh dan waktu perjalanan yang riil berdasarkan topologi jalan raya. Teknologi ini dibungkus menggunakan kontainerisasi Docker untuk menjamin konsistensi lingkungan _server_ dan membebaskan aplikasi dari biaya pemakaian API peta eksternal.

   - Nominatim: Tools yang digunakan untuk _Forward Geocoding_ (mengubah teks alamat tertentu menjadi koordinat) maupun _Reverse Geocoding_ (mengubah koordinat menjadi alamat teks yang bisa dipahami manusia).

4. Manajemen Basis Data dan Penyimpanan ( _Database_ & ORM)
   - PostgreSQL (Supabase): Dipilih sebagai sistem manajemen basis data relasional ( _Relational Database Management System_ /RDBMS) utama karena stabilitasnya dalam mengelola data relasi terstruktur, termasuk penyimpanan koordinat lokasi pelanggan.

   - Prisma ORM: Digunakan sebagai jembatan akses basis data ( _Object-Relational Mapping_ ). Pustaka ini menyediakan Functional API yang selaras dengan paradigma pemrograman fungsional yang diterapkan, sekaligus mempermudah proses manipulasi data melalui skema yang aman ( _type-safe queries_ ).

5. Autentikasi dan Keamanan
   - Supabase Auth: Mengelola mekanisme keamanan akses pengguna, yang dirancang secara fleksibel untuk mendukung otentikasi akun pengguna ( _optional login_ ) maupun akses langsung tanpa akun ( _guest mode_ ).

6. Infrastruktur dan Penyebaran ( _Deployment & Hosting_ )
   - Vercel: Digunakan sebagai platform _deployment_ utama untuk menyediakan layanan hosting bagi komponen _front-end_ Next.js dan fungsi API routes. Platform ini dipilih karena keunggulannya dalam melakukan optimalisasi aset visual serta kemampuannya untuk mempercepat waktu respons ( _response time_ ) aplikasi saat diakses oleh pengguna.

   - Tencent Cloud Lighthouse (VPS): Bertindak sebagai _Virtual Private Server_ (VPS) mandiri yang didedikasikan khusus untuk menjalankan kontainer Docker dari _Routing Engine_ OSRM secara _always-on_ dan terisolasi, dengan layanan yang diekspos melalui Cloudflare Tunnel, guna memastikan stabilitas performa kalkulasi jarak.
