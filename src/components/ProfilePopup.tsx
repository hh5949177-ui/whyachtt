"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MessageCircle, Phone, Video, User, BellOff, Bell, Copy, Flag } from "lucide-react";
import { Sheet } from "@/components/Sheet";
import { toast } from "@/components/Toaster";
import {
  type Profile,
  displayName,
  initialOf,
  getMyId,
  logCall,
  setMuted,
  startPrivateChat,
} from "@/lib/chat";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

export default function ProfilePopup({
  open,
  onClose,
  profile,
  convId,
  muted,
  onMutedChange,
}: {
  open: boolean;
  onClose: () => void;
  profile: Profile | null;
  convId?: string | null;
  muted?: boolean;
  onMutedChange?: (value: boolean) => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  if (!profile) return null;
  const name = displayName(profile);

  const ensureConv = async (): Promise<string> => {
    if (convId) return convId;
    return startPrivateChat(profile.id);
  };

  const openChat = async () => {
    onClose();
    const id = await ensureConv();
    router.push(`/chat/${id}`);
  };

  const openProfile = async () => {
    onClose();
    const id = await ensureConv();
    router.push(`/chat/${id}/info`);
  };

  const call = async (type: "voice" | "video") => {
    onClose();
    await logCall(profile.id, type);
    toast("Panggilan real-time belum aktif. Riwayat panggilan sudah dicatat.");
  };

  const toggleMute = async () => {
    if (!convId) return;
    setBusy(true);
    const next = !muted;
    await setMuted(convId, next);
    onMutedChange?.(next);
    toast(next ? "Notifikasi dibisukan" : "Notifikasi diaktifkan");
    setBusy(false);
  };

  const copyUsername = async () => {
    if (profile.username) await navigator.clipboard.writeText(`@${profile.username}`);
    toast("Username disalin");
  };

  const report = async () => {
    const me = await getMyId();
    if (!me) return;
    await createClient().from("reports").insert({
      reporter_id: me,
      profile_id: profile.id,
      conversation_id: convId ?? null,
      reason: "Dilaporkan dari profil",
    });
    onClose();
    toast("Pengguna dilaporkan. Terima kasih.");
  };

  const quick = [
    { label: "Chat", icon: MessageCircle, onClick: openChat },
    { label: "Suara", icon: Phone, onClick: () => call("voice") },
    { label: "Video", icon: Video, onClick: () => call("video") },
    { label: "Profil", icon: User, onClick: openProfile },
  ];

  return (
    <Sheet open={open} onClose={onClose}>
      <div className="flex flex-col items-center text-center pt-2">
        <div className="w-24 h-24 rounded-full bg-muted overflow-hidden flex items-center justify-center border border-border">
          {profile.avatar_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={profile.avatar_url} alt={name} className="w-full h-full object-cover" />
          ) : (
            <span className="text-3xl font-semibold text-muted-foreground">{initialOf(name)}</span>
          )}
        </div>
        <h3 className="mt-3 text-xl font-bold">{name}</h3>
        {profile.username && <p className="text-sm text-muted-foreground">@{profile.username}</p>}
        {(profile.status_message || profile.bio) && (
          <p className="mt-2 text-sm text-muted-foreground px-6">{profile.status_message || profile.bio}</p>
        )}
      </div>

      <div className="grid grid-cols-4 gap-2 mt-5">
        {quick.map((q, i) => {
          const Icon = q.icon;
          return (
            <button
              key={q.label}
              onClick={q.onClick}
              className="wa-tile flex flex-col items-center gap-1.5 py-3 rounded-2xl bg-muted hover:bg-muted/70 transition active:scale-95"
              style={{ animationDelay: `${i * 50}ms` }}
            >
              <Icon size={22} className="text-primary" />
              <span className="text-xs font-medium">{q.label}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-5 rounded-2xl bg-muted/50 divide-y divide-border overflow-hidden">
        {convId && (
          <button
            onClick={toggleMute}
            disabled={busy}
            className="w-full flex items-center gap-3 px-4 py-3.5 hover:bg-muted transition text-left"
          >
            {muted ? <Bell size={20} className="text-primary" /> : <BellOff size={20} className="text-primary" />}
            <span className="flex-1">{muted ? "Aktifkan notifikasi" : "Bisukan notifikasi"}</span>
          </button>
        )}
        <button onClick={copyUsername} className="w-full flex items-center gap-3 px-4 py-3.5 hover:bg-muted transition text-left">
          <Copy size={20} className="text-primary" />
          <span className="flex-1">Salin username</span>
        </button>
        <button onClick={report} className={cn("w-full flex items-center gap-3 px-4 py-3.5 hover:bg-muted transition text-left text-danger")}>
          <Flag size={20} />
          <span className="flex-1">Laporkan {name}</span>
        </button>
      </div>
    </Sheet>
  );
}
