"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { User, Bell, Palette, HelpCircle, LogOut, ChevronRight, Camera, Pencil, Info, MessageCircle, Phone, Video, Check } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Sheet } from "@/components/Sheet";
import Switch from "@/components/Switch";
import { toast } from "@/components/Toaster";
import { THEMES } from "@/lib/themes";
import { displayName, getMyId, initialOf, publicUrl, uploadFile, type Profile } from "@/lib/chat";
import { cn } from "@/lib/utils";

// Tema yang punya gaya CSS sendiri (yang lain belum didukung)
const SUPPORTED = new Set(["whyachat", "ios-dark", "ios-light", "whatsapp-dark", "whatsapp-light", "liquid-glass", "material-you", "oled-black", "neon-cyber"]);
const PICKABLE = THEMES.filter((t) => SUPPORTED.has(t.id));

type SheetKind = "account" | "notif" | "theme" | "help" | null;

const inputCls =
  "w-full px-4 py-3 rounded-xl bg-muted border border-border focus:outline-none focus:ring-2 focus:ring-primary/50 transition";

const NOTIF_KEYS = [
  { key: "notif_msg", label: "Pesan", desc: "Notifikasi pesan baru" },
  { key: "notif_group", label: "Grup & saluran", desc: "Notifikasi dari grup dan saluran" },
  { key: "notif_call", label: "Panggilan", desc: "Notifikasi panggilan masuk" },
  { key: "notif_sound", label: "Suara", desc: "Bunyi saat notifikasi" },
];

export default function ProfilePage() {
  const router = useRouter();
  const [me, setMe] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [sheet, setSheet] = useState<SheetKind>(null);
  const [theme, setTheme] = useState("whyachat");
  const [notif, setNotif] = useState<Record<string, boolean>>({});
  const [uploading, setUploading] = useState(false);

  const load = async () => {
    const id = await getMyId();
    setMe(id);
    if (!id) return;
    const { data } = await createClient()
      .from("profiles")
      .select("id, username, display_name, avatar_url, bio, status_message")
      .eq("id", id)
      .maybeSingle();
    setProfile((data as Profile) ?? null);
  };

  useEffect(() => {
    load();
    const saved = localStorage.getItem("theme");
    if (saved) setTheme(saved);
    const n: Record<string, boolean> = {};
    NOTIF_KEYS.forEach((k) => (n[k.key] = localStorage.getItem(k.key) !== "off"));
    setNotif(n);
  }, []);

  const applyTheme = async (id: string) => {
    setTheme(id);
    document.documentElement.setAttribute("data-theme", id);
    localStorage.setItem("theme", id);
    if (me) await createClient().from("profiles").update({ theme: id }).eq("id", me);
  };

  const setNotifValue = (key: string, value: boolean) => {
    setNotif((prev) => ({ ...prev, [key]: value }));
    localStorage.setItem(key, value ? "on" : "off");
  };

  const changeAvatar = async (file: File | undefined) => {
    if (!file || !me) return;
    setUploading(true);
    try {
      const path = await uploadFile("avatars", `users/${me}`, file, file.name);
      const url = publicUrl("avatars", path);
      const { error } = await createClient().from("profiles").update({ avatar_url: url }).eq("id", me);
      if (error) throw error;
      toast("Foto profil diperbarui");
      load();
    } catch (e: any) {
      toast(e?.message ?? "Gagal mengunggah foto");
    }
    setUploading(false);
  };

  const logout = async () => {
    await createClient().auth.signOut();
    router.push("/login");
    router.refresh();
  };

  const name = displayName(profile);

  const rows = [
    { key: "account" as const, icon: User, label: "Akun", desc: "Nama, username, bio, dan status" },
    { key: "notif" as const, icon: Bell, label: "Notifikasi", desc: "Pesan, grup, panggilan, suara" },
    { key: "theme" as const, icon: Palette, label: "Tema & Tampilan", desc: "whyachat Noir, iOS Dark & Light, dan lainnya" },
    { key: "help" as const, icon: HelpCircle, label: "Bantuan", desc: "Tentang whyachat dan kontak" },
  ];

  return (
    <div className="flex flex-col min-h-full">
      <header className="sticky top-0 z-40 bg-card/95 backdrop-blur-lg border-b border-border px-4 py-3">
        <h1 className="text-2xl font-bold">Profil</h1>
      </header>

      <div className="px-4 py-6 flex items-center gap-4 wa-fade">
        <label className="relative w-20 h-20 rounded-full bg-muted flex items-center justify-center overflow-hidden border-2 border-primary/30 cursor-pointer shrink-0">
          {profile?.avatar_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={profile.avatar_url} alt="" className="w-full h-full object-cover" />
          ) : (
            <span className="text-2xl font-semibold text-muted-foreground">{initialOf(name)}</span>
          )}
          <span className={cn("absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 hover:opacity-100 transition", uploading && "opacity-100")}>
            <Camera size={20} className="text-white" />
          </span>
          <input type="file" accept="image/*" className="hidden" onChange={(e) => changeAvatar(e.target.files?.[0])} />
        </label>
        <div className="flex-1 min-w-0">
          <h2 className="text-xl font-bold truncate">{name}</h2>
          <p className="text-sm text-muted-foreground truncate">{profile?.username ? `@${profile.username}` : ""}</p>
          <p className="text-sm text-muted-foreground truncate">{profile?.status_message || "Hai, saya pakai whyachat"}</p>
        </div>
        <button onClick={() => setSheet("account")} className="p-2 rounded-full hover:bg-muted transition text-primary" aria-label="Edit profil">
          <Pencil size={18} />
        </button>
      </div>

      <div className="flex-1 px-2 pb-4">
        {rows.map((item, idx) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              onClick={() => setSheet(item.key)}
              className="wa-tile w-full flex items-center gap-4 px-3 py-3.5 rounded-xl hover:bg-muted/60 transition text-left"
              style={{ animationDelay: `${idx * 40}ms` }}
            >
              <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center shrink-0">
                <Icon size={20} className="text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium">{item.label}</p>
                <p className="text-sm text-muted-foreground truncate">{item.desc}</p>
              </div>
              <ChevronRight size={18} className="text-muted-foreground shrink-0" />
            </button>
          );
        })}

        <button onClick={logout} className="w-full flex items-center gap-4 px-3 py-3.5 rounded-xl hover:bg-danger/10 transition text-left mt-2 text-danger">
          <div className="w-10 h-10 rounded-full bg-danger/10 flex items-center justify-center shrink-0">
            <LogOut size={20} />
          </div>
          <div className="flex-1">
            <p className="font-medium">Keluar</p>
            <p className="text-sm opacity-70">Keluar dari akun ini</p>
          </div>
        </button>
      </div>

      <AccountSheet open={sheet === "account"} onClose={() => setSheet(null)} me={me} profile={profile} onSaved={() => { setSheet(null); load(); }} />

      <Sheet open={sheet === "notif"} onClose={() => setSheet(null)} title="Notifikasi">
        <div className="rounded-2xl bg-muted/50 divide-y divide-border overflow-hidden">
          {NOTIF_KEYS.map((k) => (
            <div key={k.key} className="flex items-center gap-3 px-4 py-3.5">
              <div className="flex-1 min-w-0">
                <p className="font-medium">{k.label}</p>
                <p className="text-xs text-muted-foreground">{k.desc}</p>
              </div>
              <Switch on={notif[k.key] ?? true} onChange={(v) => setNotifValue(k.key, v)} />
            </div>
          ))}
        </div>
      </Sheet>

      <Sheet open={sheet === "theme"} onClose={() => setSheet(null)} title="Tema & Tampilan">
        <div className="grid grid-cols-2 gap-3">
          {PICKABLE.map((t, i) => {
            const active = theme === t.id;
            return (
              <button
                key={t.id}
                onClick={() => applyTheme(t.id)}
                className={cn(
                  "wa-tile relative p-4 rounded-2xl border-2 transition-all text-left",
                  active ? "border-primary bg-primary/10" : "border-border hover:border-muted-foreground/50"
                )}
                style={{ animationDelay: `${i * 40}ms` }}
              >
                <div className={cn("w-10 h-10 rounded-full mb-3 shadow-lg", active && "wa-pulse")} style={{ backgroundColor: t.color }} />
                <p className="font-medium text-sm">{t.name}</p>
                {active && (
                  <span className="absolute top-2 right-2 text-primary">
                    <Check size={16} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </Sheet>

      <Sheet open={sheet === "help"} onClose={() => setSheet(null)} title="Bantuan">
        <div className="space-y-4 text-sm">
          <div className="rounded-2xl bg-muted/50 p-4 flex gap-3">
            <Info size={20} className="text-primary shrink-0" />
            <div>
              <p className="font-medium">Tentang whyachat</p>
              <p className="text-muted-foreground mt-1">Pesan, status, dan panggilan dalam satu aplikasi. Versi 2.0.</p>
            </div>
          </div>
          <div className="rounded-2xl bg-muted/50 p-4 space-y-2">
            <p className="font-medium">Tips</p>
            <p className="text-muted-foreground">• Tekan lama pesan untuk membalas, meneruskan, atau menghapus.</p>
            <p className="text-muted-foreground">• Tahan ikon mikrofon untuk merekam pesan suara.</p>
            <p className="text-muted-foreground">• Pesan hanya bisa dihapus untuk semua orang jika kamu pengirimnya.</p>
          </div>
        </div>
      </Sheet>
    </div>
  );
}

function AccountSheet({
  open,
  onClose,
  me,
  profile,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  me: string | null;
  profile: Profile | null;
  onSaved: () => void;
}) {
  const [displayNameVal, setDisplayNameVal] = useState("");
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open && profile) {
      setDisplayNameVal(profile.display_name ?? "");
      setUsername(profile.username ?? "");
      setBio(profile.bio ?? "");
      setStatus(profile.status_message ?? "");
    }
  }, [open, profile]);

  const save = async () => {
    if (!me) return;
    const cleanUser = username.toLowerCase().replace(/[^a-z0-9_]/g, "");
    if (cleanUser.length < 3) return toast("Username minimal 3 karakter (huruf, angka, atau _)");
    setBusy(true);
    const { error } = await createClient()
      .from("profiles")
      .update({
        display_name: displayNameVal.trim() || null,
        username: cleanUser,
        bio: bio.trim() || null,
        status_message: status.trim() || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", me);
    setBusy(false);
    if (error) return toast(error.message.includes("unique") ? "Username sudah dipakai" : error.message);
    toast("Profil disimpan");
    onSaved();
  };

  return (
    <Sheet open={open} onClose={onClose} title="Akun">
      <div className="space-y-4">
        <div>
          <label className="text-sm font-medium mb-1.5 block">Nama tampilan</label>
          <input value={displayNameVal} onChange={(e) => setDisplayNameVal(e.target.value)} maxLength={40} className={inputCls} />
        </div>
        <div>
          <label className="text-sm font-medium mb-1.5 block">Username</label>
          <input value={username} onChange={(e) => setUsername(e.target.value)} maxLength={30} className={inputCls} placeholder="username_kamu" />
          <p className="text-xs text-muted-foreground mt-1.5">Teman bisa menambahkanmu dengan username ini.</p>
        </div>
        <div>
          <label className="text-sm font-medium mb-1.5 block">Status</label>
          <input value={status} onChange={(e) => setStatus(e.target.value)} maxLength={120} className={inputCls} placeholder="Hai, saya pakai whyachat" />
        </div>
        <div>
          <label className="text-sm font-medium mb-1.5 block">Bio</label>
          <textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={3} maxLength={200} className={cn(inputCls, "resize-none")} />
        </div>
        <button onClick={save} disabled={busy} className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-semibold disabled:opacity-50 transition">
          {busy ? "Menyimpan…" : "Simpan"}
        </button>
      </div>
    </Sheet>
  );
}
