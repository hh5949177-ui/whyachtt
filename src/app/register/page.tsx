"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { Mail, User, Lock, Loader2 } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import GoogleButton from "@/components/GoogleButton";

type Mode = "password" | "otp";

const inputCls =
  "w-full pl-11 pr-4 py-3 rounded-xl bg-muted border border-border focus:outline-none focus:ring-2 focus:ring-primary/50 transition";
const btnCls =
  "w-full py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:opacity-90 transition disabled:opacity-50 flex items-center justify-center gap-2";

export default function RegisterPage() {
  const [mode, setMode] = useState<Mode>("password");
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState<"form" | "otp">("form");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((value) => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const show = (text: string, error: boolean) => {
    setMessage(text);
    setIsError(error);
  };

  const readableAuthError = (error: { message: string }) => {
    const text = error.message.toLowerCase();
    if (text.includes("rate limit") || text.includes("too many") || text.includes("email rate")) {
      return "Terlalu banyak permintaan email. Tunggu beberapa menit sebelum meminta kode baru.";
    }
    if (text.includes("already registered") || text.includes("already exists")) {
      return "Email ini sudah terdaftar. Silakan masuk melalui halaman login.";
    }
    if (text.includes("password should be at least")) {
      return "Sandi minimal 6 karakter.";
    }
    if (text.includes("error sending") || text.includes("sending magic link") || text.includes("sending confirmation")) {
      console.error("[auth] Supabase gagal mengirim email:", error.message);
      return "Server gagal mengirim email kode. Tunggu beberapa menit lalu coba lagi, atau hubungi admin whyachat.";
    }
    return error.message;
  };

  const saveProfile = async (userId: string, name: string, userEmail: string) => {
    const base = userEmail.split("@")[0];
    await supabase.from("profiles").upsert({
      id: userId,
      display_name: name || base,
      username: base.toLowerCase().replace(/[^a-z0-9]/g, ""),
    });
  };

  const goHome = () => {
    router.push("/chat");
    router.refresh();
  };

  const switchMode = (next: Mode) => {
    setMode(next);
    setStep("form");
    setOtp("");
    show("", false);
  };

  // Daftar dengan sandi
  const handlePasswordSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    show("", false);
    const normalizedEmail = email.trim().toLowerCase();
    const { data, error } = await supabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: { data: { display_name: displayName } },
    });
    if (error) {
      show(readableAuthError(error), true);
      setLoading(false);
      return;
    }
    if (data.session && data.user) {
      await saveProfile(data.user.id, displayName, normalizedEmail);
      goHome();
      return;
    }
    // Konfirmasi email masih aktif di Supabase
    show("Akun dibuat. Cek email untuk konfirmasi, lalu masuk dengan sandi.", false);
    setLoading(false);
  };

  // Daftar dengan kode OTP
  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    show("", false);
    const normalizedEmail = email.trim().toLowerCase();
    const { error } = await supabase.auth.signInWithOtp({
      email: normalizedEmail,
      options: { shouldCreateUser: true, data: { display_name: displayName } },
    });
    if (error) {
      show(readableAuthError(error), true);
    } else {
      setEmail(normalizedEmail);
      setStep("otp");
      setCooldown(60);
      show("Kode OTP 6 digit telah dikirim. Cek inbox atau folder spam.", false);
    }
    setLoading(false);
  };

  const handleResendOtp = async () => {
    if (cooldown > 0 || loading) return;
    setLoading(true);
    show("", false);
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { shouldCreateUser: true, data: { display_name: displayName } },
    });
    if (error) {
      show(readableAuthError(error), true);
      if (error.message.toLowerCase().includes("rate limit")) setCooldown(60);
    } else {
      setCooldown(60);
      show("Kode OTP baru telah dikirim. Gunakan kode yang paling baru.", false);
    }
    setLoading(false);
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    show("", false);
    const { data, error } = await supabase.auth.verifyOtp({ email, token: otp, type: "email" });
    if (error) {
      show(readableAuthError(error), true);
      setLoading(false);
      return;
    }
    if (data.user) {
      await saveProfile(data.user.id, displayName, email);
    }
    goHome();
  };

  const nameField = (
    <div>
      <label className="text-sm font-medium mb-1.5 block">Nama Tampilan</label>
      <div className="relative">
        <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
        <input
          type="text"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          placeholder="Nama kamu"
          required
          className={inputCls}
        />
      </div>
    </div>
  );

  const emailField = (
    <div>
      <label className="text-sm font-medium mb-1.5 block">Email</label>
      <div className="relative">
        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="nama@email.com"
          required
          className={inputCls}
        />
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background px-4">
      <div className="w-full max-w-md">
        <div className="flex flex-col items-center mb-8">
          <div className="relative w-24 h-24 mb-4">
            <Image src="/icon.png" alt="whyachat" fill className="object-contain drop-shadow-2xl" priority />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Buat Akun</h1>
          <p className="text-muted-foreground mt-1 text-sm">Bergabung dengan whyachat</p>
        </div>

        <div className="bg-card border border-border rounded-2xl p-6 shadow-xl wa-rise wa-glow-card">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-muted mb-5">
            {(["password", "otp"] as Mode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => switchMode(m)}
                className={`py-2 rounded-lg text-sm font-medium transition ${
                  mode === m ? "bg-card text-foreground shadow" : "text-muted-foreground"
                }`}
              >
                {m === "password" ? "Sandi" : "Kode OTP"}
              </button>
            ))}
          </div>

          {mode === "password" ? (
            <form onSubmit={handlePasswordSignup} className="space-y-4">
              {nameField}
              {emailField}
              <div>
                <label className="text-sm font-medium mb-1.5 block">Sandi</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    required
                    minLength={6}
                    className={inputCls}
                  />
                </div>
              </div>
              <button type="submit" disabled={loading} className={btnCls}>
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Daftar"}
              </button>
            </form>
          ) : step === "form" ? (
            <form onSubmit={handleSendOtp} className="space-y-4">
              {nameField}
              {emailField}
              <button type="submit" disabled={loading} className={btnCls}>
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Kirim Kode OTP"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div>
                <label className="text-sm font-medium mb-1.5 block">Kode OTP</label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="Masukkan 6 digit kode"
                  required
                  pattern="[0-9]{6}"
                  minLength={6}
                  maxLength={6}
                  className="w-full px-4 py-3 rounded-xl bg-muted border border-border focus:outline-none focus:ring-2 focus:ring-primary/50 transition text-center text-2xl tracking-widest"
                />
                <p className="text-xs text-muted-foreground mt-2">
                  Kode dikirim ke <span className="text-foreground">{email}</span>
                </p>
              </div>
              <button type="submit" disabled={loading || otp.length !== 6} className={btnCls}>
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Verifikasi & Daftar"}
              </button>
              <button type="button" onClick={handleResendOtp} disabled={loading || cooldown > 0} className="w-full text-sm text-primary disabled:text-muted-foreground">
                {cooldown > 0 ? `Kirim ulang kode dalam ${cooldown} detik` : "Kirim ulang kode OTP"}
              </button>
              <button type="button" onClick={() => switchMode("otp")} className="w-full text-sm text-muted-foreground hover:text-foreground transition">
                Kembali
              </button>
            </form>
          )}

          {message && (
            <p className={`mt-4 text-sm text-center ${isError ? "text-danger" : "text-success"}`}>{message}</p>
          )}

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-card px-3 text-muted-foreground">atau</span>
            </div>
          </div>

          <GoogleButton onError={(m) => show(m, true)} />
        </div>

        <p className="text-center text-sm text-muted-foreground mt-6">
          Sudah punya akun?{" "}
          <Link href="/login" className="text-primary font-medium hover:underline">
            Masuk
          </Link>
        </p>
      </div>
    </div>
  );
}
