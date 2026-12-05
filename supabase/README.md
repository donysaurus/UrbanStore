# Panduan Setup Database & Google OAuth Supabase — UrbanStore

Dokumen ini berisi panduan langkah demi langkah bagi Database Administrator (DBA) dan developer untuk mengaktifkan skema database, Row Level Security (RLS), transaksi stok atomik, serta autentikasi **Lanjutkan dengan Google** untuk 2 role (`admin` dan `customer`) di Supabase.

## 1. Struktur File
- `supabase/schema.sql`: Skema lengkap PostgreSQL (enum, tabel, indeks, trigger profil otomatis `handle_new_user`, proteksi eskalasi role, fungsi RPC atomik, dan RLS policies).
- `supabase/seed.sql`: Data awal produk kurasi, varian ukuran (cm), metode pengiriman, metode pembayaran, dan kode promo (`URBAN10`, `HEMAT50`).

## 2. Langkah Eksekusi SQL di Supabase Dashboard
1. Buka **Supabase Dashboard** project Anda (`eupbvvjdwgpdveznvxlq`).
2. Masuk ke menu **SQL Editor** → klik **New query**.
3. Jalankan `supabase/schema.sql`, lalu jalankan `supabase/seed.sql`.

## 3. Setup Google OAuth di Google Cloud Console & Supabase
1. **Google Cloud Console (`https://console.cloud.google.com`)**:
   - Buat/pilih project → buka **APIs & Services → OAuth consent screen** (pilih **External**, isi App name `UrbanStore`, support email, lalu simpan).
   - Buka **APIs & Services → Credentials → Create Credentials → OAuth client ID**.
   - Pilih Application type: **Web application**.
   - Di **Authorized JavaScript origins**, masukkan:
     - `http://localhost:5173`
     - `https://urbanstore1983-nu.vercel.app` (domain production Vercel Anda)
   - Di **Authorized redirect URIs**, masukkan Callback URL Supabase Anda:
     - `https://eupbvvjdwgpdveznvxlq.supabase.co/auth/v1/callback`
   - Klik **Create**, lalu salin **Client ID** dan **Client Secret**.
2. **Supabase Dashboard**:
   - Buka **Authentication → Providers → Google** → aktifkan **Enable Sign in with Google**.
   - Tempel **Client ID** dan **Client Secret** dari Google Cloud Console → klik **Save**.
   - Buka **Authentication → URL Configuration**:
     - **Site URL**: `https://urbanstore1983-nu.vercel.app` (atau `http://localhost:5173` saat dev lokal)
     - **Redirect URLs**: tambahkan `http://localhost:5173/**` dan `https://urbanstore1983-nu.vercel.app/**`.
3. **File `.env`**:
   - Frontend cukup menggunakan `VITE_SUPABASE_URL` dan `VITE_SUPABASE_PUBLISHABLE_KEY` (Client ID & Client Secret Google disimpan aman di **Supabase Dashboard**, **bukan** di `.env` frontend!).

## 4. Membuat Akun Role `admin` dan `customer`
Setiap login pertama kali dengan Google otomatis membuat profil di `public.profiles` dengan role **`customer`** melalui trigger `public.handle_new_user()`.

Untuk mempromosikan akun Google tertentu menjadi **Admin**:
1. Login sekali lewat tombol **Lanjutkan dengan Google** di `/login`.
2. Jalankan query SQL berikut di **Supabase SQL Editor**:
   ```sql
   UPDATE public.profiles
   SET role = 'admin'
   WHERE email = 'email-google-admin@gmail.com';
   ```
3. Refresh atau login ulang di `/login` — akun tersebut akan otomatis diarahkan ke **Admin Portal (`/admin/orders`)**.
