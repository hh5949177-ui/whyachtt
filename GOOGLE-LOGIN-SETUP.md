# Mengaktifkan Login Google di whyachat

Callback URL aplikasi: `https://whyachatt.vercel.app/auth/callback`
Supabase project: `https://fflzpgfqtwprryqumojk.supabase.co`

## 1. Google Cloud Console
1. Buka https://console.cloud.google.com → buat project baru (misal `whyachat`).
2. **APIs & Services → OAuth consent screen**: isi nama aplikasi `whyachat` dan email kamu. Jika status **Testing**, tambahkan email yang boleh login di **Test users**.
3. **APIs & Services → Credentials → Create Credentials → OAuth client ID** → pilih **Web application**.
4. Di **Authorized redirect URIs** tambahkan persis:
   `https://fflzpgfqtwprryqumojk.supabase.co/auth/v1/callback`
5. Salin **Client ID** dan **Client secret**.

## 2. Supabase
1. Dashboard → **Authentication → Providers → Google** → aktifkan.
2. Tempel Client ID dan Client secret → Save.
3. **Authentication → URL Configuration**:
   - Site URL: `https://whyachatt.vercel.app`
   - Redirect URLs: tambahkan `https://whyachatt.vercel.app/auth/callback`

## 3. Login sandi tanpa email konfirmasi
Daftar dengan sandi akan langsung masuk jika konfirmasi email dimatikan:
**Authentication → Providers → Email → matikan "Confirm email"** → Save.
Dengan opsi ini pendaftaran sandi tidak mengirim email, sehingga tidak terpengaruh masalah SMTP.

## 4. Deploy ulang
Deploy ulang di Vercel setelah mengubah Environment Variables atau kode.
