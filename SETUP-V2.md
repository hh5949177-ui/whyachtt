# whyachat v2: langkah setelah update

## 1. Jalankan migrasi database
Supabase → SQL Editor → New query → tempel isi `supabase/migration-v2.sql` → Run.
File ini menambah kolom & tabel (reaksi, pesan berbintang, riwayat tersembunyi, laporan),
kebijakan akses (RLS), bucket penyimpanan (`chat-files`, `statuses`, `avatars`), dan realtime.

## 2. Pengaturan login
- Authentication → Providers → Email → matikan **Confirm email** agar daftar dengan sandi langsung masuk.
- Ikuti `GOOGLE-LOGIN-SETUP.md` untuk login Google.

## 3. Deploy
Pastikan Environment Variables Vercel terisi (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`), lalu deploy ulang.

## Catatan
- Panggilan suara/video real-time belum aktif (perlu WebRTC). Tombol panggilan mencatat riwayat.
- Centang baca (✓✓) belum ada; hitungan pesan belum dibaca dihitung dari 500 pesan terakhir.
- Fitur admin hanya di bot Telegram (`bot/`). Halaman `/admin` sudah dihapus.
