# whyachat

WhatsApp-like messaging app  
**Next.js 15 + Supabase + Telegram Bot**

---

## Deploy ke Vercel (Paling Mudah)

### 1. Siapkan Supabase dulu
1. Buka [supabase.com/dashboard](https://supabase.com/dashboard)
2. Pilih project kamu
3. Buka **SQL Editor** → New query
4. Copy semua isi file `supabase/schema.sql` → Paste → Run
5. Buka **Authentication → Providers**
   - Aktifkan **Email**
   - Aktifkan **Google** (isi Client ID & Secret dari Google Cloud)

### 2. Deploy ke Vercel
1. Buat akun di [github.com](https://github.com) (kalau belum)
2. Buat repository baru (contoh nama: `whyachat`)
3. Upload **semua isi folder** `whyachat-app` ke repository tersebut
4. Buka [vercel.com](https://vercel.com) → Login pakai GitHub
5. Klik **Add New Project** → pilih repository `whyachat`
6. Di bagian **Environment Variables**, tambahkan 2 ini:

| Name | Value |
|------|-------|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://fflzpgfqtwprryqumojk.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZmbHpwZ2ZxdHdwcnJ5cXVtb2prIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5OTkzNjQsImV4cCI6MjExMjU3NTM2NH0.r0Q_YoEbmFOhX_rlp5HKK8hsDE0xW0u--oUJZPWklhE` |

7. Klik **Deploy**
8. Tunggu selesai → kamu dapat link seperti:  
   `https://whyachat-xxxx.vercel.app`

### 3. Setelah Deploy
Di Supabase → **Authentication → URL Configuration**:
- Site URL: `https://whyachat-xxxx.vercel.app`
- Redirect URLs: `https://whyachat-xxxx.vercel.app/auth/callback`

---

## Fitur yang tersedia

- Bottom Dock: Chat · Status · Panggilan · Profil
- Login Google + Email OTP
- Room Chat + Long-press menu (reaksi, balas, hapus hanya untuk kita, dll)
- Tema default **whyachat Noir** (hitam + cahaya putih, animasi)
- Tema **iOS Dark** & **iOS Light** (Pengaturan → Tema & Tampilan)
- 35+ tema lain (Liquid Glass, Material You, dll)
- Admin Panel (`/admin`)
- Telegram Bot (folder `bot/`)
- Warning Fullscreen
- Schema lengkap (roles, verifikasi, suspend, banding)

---

## Jalankan Lokal (Komputer)

```bash
npm install
npm run dev
```

Buka http://localhost:3000
