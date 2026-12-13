# whyachat - Email OTP 6 Digit

## Supabase wajib dikonfigurasi untuk OTP

Aplikasi memakai `signInWithOtp()` dan `verifyOtp({ type: "email" })`. Agar email menampilkan kode 6 digit (bukan tombol/link localhost), ubah template email Supabase:

1. Supabase Dashboard → Authentication → Email Templates.
2. Pada **Confirm signup**, isi tautan/konten email dengan token OTP, misalnya:

```html
<h2>Verifikasi whyachat</h2>
<p>Masukkan kode 6 digit berikut di aplikasi whyachat:</p>
<h1>{{ .Token }}</h1>
<p>Kode ini hanya berlaku sesuai masa berlaku OTP yang diatur di Supabase.</p>
```

3. Pada template **Magic Link** (untuk login), gunakan `{{ .Token }}` juga, bukan `{{ .ConfirmationURL }}`. Contoh:

```html
<h2>Kode masuk whyachat</h2>
<p>Masukkan kode 6 digit berikut di aplikasi:</p>
<h1>{{ .Token }}</h1>
```

4. Authentication → URL Configuration: atur **Site URL** ke domain Vercel whyachat yang sebenarnya. Hapus URL localhost dari Redirect URLs jika tidak dipakai untuk development. Alur OTP email tidak membutuhkan link callback.
5. Untuk menghindari batas email bawaan Supabase, konfigurasi Custom SMTP di Authentication → SMTP Settings menggunakan penyedia email yang kamu miliki dan sudah verifikasi domainnya. Kode aplikasi tidak dapat menghapus batas rate limit provider.
6. Deploy ulang setelah mengatur Environment Variables Vercel: `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

## Perubahan di aplikasi
- Login dan daftar memakai input OTP numerik 6 digit.
- Tombol verifikasi aktif setelah 6 digit dimasukkan.
- Ada jeda 60 detik sebelum tombol kirim ulang aktif. Ini perlindungan sisi UI; batas server Supabase/SMTP tetap berlaku.
- Pesan rate limit dibuat lebih mudah dipahami.

Jalankan `npm install` lalu `npm run build` untuk memeriksa project.

## Troubleshooting: "Error sending magic link email"

Pesan ini berasal dari Supabase (bukan dari kode aplikasi), artinya server Supabase gagal mengirim email. Cek berurutan:

1. **Template email rusak**: buka Authentication → Email Templates. Pastikan **Confirm signup** dan **Magic Link** tidak punya kode/tag yang salah (misalnya kurung `{{ }}` yang tidak tertutup). Simpan ulang setelah memperbaikinya.
2. **SMTP belum benar**: jika memakai Custom SMTP, cek host, port, username, dan password. Kesalahan kredensial menyebabkan semua email gagal dikirim.
3. **Batas email bawaan**: sender bawaan Supabase hanya untuk percobaan dan dibatasi jumlahnya. Untuk pemakaian nyata, pakai Custom SMTP.
4. **Lihat log penyebab**: buka Logs → Auth di Supabase dan cari baris error saat `/otp` dipanggil. Isi pesan log menunjukkan penyebab sebenarnya.

Setelah memperbaiki salah satu hal di atas, tunggu beberapa menit (akibat batas permintaan), lalu coba kirim kode lagi.
