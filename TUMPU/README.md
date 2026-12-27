# Tumpu — Operasional & Pelaporan Harian JChicken

**Tumpu** adalah aplikasi web *mobile-first* sekaligus **Progressive Web App (PWA)** untuk pelaporan operasional restoran non-kasir **JChicken**. Dibangun murni dengan **HTML**, **CSS (Tailwind CDN)**, **Vanilla JavaScript**, dan **Supabase JS SDK (`@supabase/supabase-js`)** — tanpa PHP, tanpa server lokal, dan tanpa Laragon.

---

## Fitur Utama

- **Autentikasi Supabase Auth** (`signInWithPassword`) dengan pengambilan `role` (`admin` / `user`) dan `nama_lengkap` dari tabel `profiles`.
- **2 Role Hak Akses**:
  - **`user` (Crew)**: mengakses Beranda, Lapor (Waste, TF In/Out, Meal Karyawan, Sales Khusus), dan Riwayat miliknya sendiri.
  - **`admin` (Manajer / BA)**: dapat mengisi laporan, melihat **semua** laporan di Riwayat dengan tombol **Setujui / Tolak**, serta mengakses halaman **`kelola_akun.html`** untuk membuat akun baru (`user` / `admin`) menggunakan *secondary Supabase client* (`persistSession: false`) tanpa ter-logout.
- **Komponen Slide-to-Submit** berwarna `#0F766E` pada semua formulir laporan untuk mencegah pengiriman ganda.
- **Upload Foto & Bukti** langsung ke bucket publik Supabase Storage (`bukti-laporan`) dengan kompresi otomatis untuk foto kamera berukuran besar.
- **Siap PWA (Android & iOS)**: dilengkapi `manifest.json`, `sw.js`, ikon PNG/SVG, meta tag iOS (`viewport-fit=cover`, `apple-mobile-web-app-capable`), dan `env(safe-area-inset-bottom)` pada Bottom Navigation Bar.

---

## Struktur File

```text
TUMPU/
├── index.html               # Beranda (ringkasan harian, shortcut lapor, aktivitas terbaru)
├── login.html               # Halaman login Supabase Auth
├── lapor.html               # Menu pilih jenis laporan
├── lapor_waste.html         # Form Laporan Waste (wajib kamera langsung)
├── lapor_tf.html            # Form Laporan TF In/Out (7 cabang JChicken)
├── lapor_meal.html          # Form Laporan Meal Karyawan (wajib kamera langsung)
├── lapor_sales.html         # Form Laporan Sales Khusus (Big Order, Reservasi, KOL)
├── riwayat.html             # Riwayat 4 tab + filter tanggal + Setujui/Tolak admin
├── operasional.html         # Profil, daftar 7 cabang, tombol install PWA, & logout
├── kelola_akun.html         # Khusus Admin: buat akun baru (secondary client) & daftar akun
├── config.js                # Placeholder SUPABASE_URL, SUPABASE_ANON_KEY, & konstanta
├── manifest.json            # Konfigurasi Web App Manifest (PWA)
├── sw.js                    # Service Worker untuk caching app shell
├── supabase_schema.sql      # Script SQL pembuatan tabel, RLS, & bucket bukti-laporan
├── assets/
│   ├── css/
│   │   └── app.css          # Styling kustom, safe-area iOS, & Slide-to-Submit
│   ├── js/
│   │   ├── app.js           # Client Supabase, auth guard, upload foto, nav bar, modal
│   │   └── slide-submit.js  # Komponen reusable Slide-to-Submit
│   └── icons/
│       ├── icon.svg
│       ├── icon-192.png
│       ├── icon-512.png
│       └── apple-touch-icon.png
└── README.md
```

---

## Cara Setup & Isi `config.js`

1. Buat proyek baru di [Supabase](https://supabase.com).
2. Buka **SQL Editor** → **New Query**, salin isi file **`supabase_schema.sql`**, lalu klik **Run**.
   Script ini akan membuat:
   - Tabel `profiles`, `laporan_waste`, `laporan_tf`, `laporan_meal`, dan `laporan_sales`
   - Kebijakan Row Level Security (RLS) untuk `user` & `admin`
   - Bucket Storage publik bernama **`bukti-laporan`**
3. Buat akun Admin pertama di **Authentication** → **Users** → **Add User**.
4. Daftarkan role admin-nya lewat SQL Editor:
   ```sql
   insert into public.profiles (id, nama_lengkap, email, role, cabang)
   values ('UUID_USER_ADMIN', 'Nama Manajer', 'admin@jchicken.id', 'admin', 'JChicken UI');
   ```
5. Buka **Project Settings** → **API**, salin **Project URL** dan **anon / publishable key**.
6. Buka file **`config.js`**, lalu ganti placeholder berikut:
   ```js
   window.TUMPU_CONFIG = {
     SUPABASE_URL: "https://YOUR_PROJECT_ID.supabase.co",
     SUPABASE_ANON_KEY: "YOUR_SUPABASE_ANON_KEY",
     STORAGE_BUCKET: "bukti-laporan",
     ...
   };
   ```

> **Tips untuk fitur Kelola Akun:** Di Supabase Dashboard → **Authentication** → **Providers** → **Email**, Anda dapat menonaktifkan *Confirm email* jika ingin akun baru yang dibuat Admin langsung bisa login tanpa verifikasi email terlebih dahulu.

---

## Cara Deploy Gratis (Tanpa Server Lokal)

Karena Tumpu hanya berupa file statis (HTML, CSS, JS), Anda bisa langsung hosting gratis dengan HTTPS (wajib agar PWA dan kamera HP berfungsi).

### 1. Vercel
1. Upload folder `TUMPU` ke repository GitHub.
2. Buka [vercel.com](https://vercel.com) → **Add New Project** → pilih repository `TUMPU`.
3. Biarkan **Framework Preset** = `Other` dan **Output Directory** kosong (root).
4. Klik **Deploy**.

### 2. Netlify
1. Buka [app.netlify.com](https://app.netlify.com) → **Add new site** → **Deploy manually**.
2. Drag & drop langsung folder `TUMPU` ke area upload (atau hubungkan via GitHub).
3. Tunggu beberapa detik hingga URL `https://...netlify.app` aktif.

### 3. Cloudflare Pages
1. Buka [dash.cloudflare.com](https://dash.cloudflare.com) → **Workers & Pages** → **Create** → **Pages**.
2. Hubungkan repository GitHub `TUMPU` (atau gunakan fitur **Direct Upload**).
3. Build command: *(kosongkan)*, Build output directory: `/`.
4. Klik **Save and Deploy**.

---

## Cara Install sebagai PWA di HP

> Pastikan Anda membuka URL HTTPS hasil deploy (bukan file `file://`).

### Android (Google Chrome)
1. Buka URL aplikasi **Tumpu** di Chrome.
2. Ketuk menu **titik tiga (⋮)** di pojok kanan atas.
3. Pilih **Install aplikasi** / **Tambahkan ke layar utama**.
4. Ikon **Tumpu** akan muncul di Home Screen dan terbuka layar penuh tanpa address bar.

### iOS / iPhone (Safari)
1. Buka URL aplikasi **Tumpu** di **Safari** (disarankan Safari, bukan Chrome iOS).
2. Ketuk ikon **Bagikan (Share)** di bagian bawah layar.
3. Gulir ke bawah lalu pilih **Tambahkan ke Layar Utama (Add to Home Screen)**.
4. Ketuk **Tambah (Add)** di pojok kanan atas.
5. Aplikasi **Tumpu** siap digunakan dengan area aman (*safe area*) yang sudah menyesuaikan garis *home indicator* iPhone.
