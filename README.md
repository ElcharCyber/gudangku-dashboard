# Gudangku

Dashboard inventaris Next.js App Router dengan autentikasi Supabase dan role `admin` / `staff`.

## Menjalankan aplikasi

1. Pasang dependensi:

   ```bash
   npm install
   ```

   Package Supabase yang digunakan adalah `@supabase/supabase-js` dan `@supabase/ssr` (dapat dipasang manual dengan `npm install @supabase/supabase-js @supabase/ssr`).

2. Salin `.env.example` menjadi `.env.local`, lalu isi URL project dan anon key Supabase.
3. Isi `SUPABASE_SERVICE_ROLE_KEY` hanya di environment server lokal/deployment untuk mengirim undangan staff. Jangan beri prefix `NEXT_PUBLIC_` dan jangan pernah mengekspos key ini di browser.
4. Pastikan tabel, enum, foreign key, trigger stok, dan kebijakan RLS sesuai dengan skema project Supabase.
5. Jalankan:

   ```bash
   npm run dev
   ```

Buka [http://localhost:3000](http://localhost:3000). Pengguna harus memiliki akun Supabase Auth dan profil aktif yang cocok di tabel `profiles`. Role dibaca dari database. Buat akun Auth admin pertama melalui Supabase Dashboard, lalu masukkan profil awal dengan `id` yang sama seperti `auth.users.id` dan `role = 'admin'`.

## Fitur database

- Item dan kategori dibaca/ditulis melalui Supabase; transaksi stok dicatat di `stock_transactions`.
- `IN` dan `OUT` menggunakan jumlah positif. `ADJUSTMENT` menggunakan selisih bertanda: positif menambah dan negatif mengurangi stok. Trigger database harus mendukung semantik ini.
- Staff dapat mencatat transaksi dan memperbarui detail barang. Hanya admin yang melihat fitur pengelolaan karyawan/kategori dan menghapus barang.
- Mengundang staff memakai Supabase Auth Admin API di route server yang memerlukan service-role key. Karyawan yang dinonaktifkan tetap tersimpan pada `profiles` untuk menjaga riwayat transaksi dan aksesnya diblokir.
- Rute dashboard memerlukan sesi aktif serta profil `is_active`; `middleware.ts` memperbarui sesi Supabase.

Pastikan Supabase Auth email invitations dan URL redirect `/auth/callback` diizinkan pada konfigurasi Authentication project. Kebijakan RLS tetap harus membatasi akses sesuai role; anon key tidak menggantikan RLS.
