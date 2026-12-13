"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, MoreVertical, MessageSquarePlus, UserPlus, Users, Megaphone, CheckCheck, Settings } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import MenuPopover, { type MenuItem } from "@/components/MenuPopover";
import CreateSheet, { type CreateMode } from "@/components/CreateSheet";
import ProfilePopup from "@/components/ProfilePopup";
import { ActionSheet } from "@/components/Sheet";
import { toast } from "@/components/Toaster";
import { fmtTime, initialOf, loadChatRows, markRead, type ChatRow, type Profile } from "@/lib/chat";
import { cn } from "@/lib/utils";

function previewText(last: any): string {
  if (!last) return "Belum ada pesan";
  if (last.deleted_for_everyone) return "🚫 Pesan dihapus";
  switch (last.type) {
    case "text":
      return last.content ?? "";
    case "image":
      return "📷 Foto";
    case "video":
      return "🎥 Video";
    case "audio":
      return "🎤 Pesan suara";
    case "sticker":
      return "Stiker";
    default:
      return `📄 ${last.file_name ?? "Dokumen"}`;
  }
}

export default function ChatPage() {
  const router = useRouter();
  const [rows, setRows] = useState<ChatRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);
  const [createMode, setCreateMode] = useState<CreateMode | null>(null);
  const [profile, setProfile] = useState<{ profile: Profile; row: ChatRow } | null>(null);

  const load = useCallback(async () => {
    setRows(await loadChatRows());
    setLoaded(true);
  }, []);

  useEffect(() => {
    load();
    const sb = createClient();
    const ch = sb
      .channel("chat-list")
      .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "conversation_members" }, () => load())
      .subscribe();
    return () => {
      sb.removeChannel(ch);
    };
  }, [load]);

  const openCreate = (mode: CreateMode) => {
    setCreateMode(mode);
  };

  const markAllRead = async () => {
    await Promise.all(rows.map((r) => markRead(r.id)));
    toast("Semua chat ditandai dibaca");
    load();
  };

  const menuItems: MenuItem[] = [
    { label: "Tambah kontak", icon: UserPlus, onSelect: () => openCreate("contact") },
    { label: "Buat grup", icon: Users, onSelect: () => openCreate("group") },
    { label: "Buat saluran", icon: Megaphone, onSelect: () => openCreate("channel") },
    { label: "Tandai semua dibaca", icon: CheckCheck, onSelect: markAllRead },
    { label: "Pengaturan", icon: Settings, onSelect: () => router.push("/profile") },
  ];

  const filtered = rows.filter((r) => r.title.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <div className="flex flex-col min-h-full">
      <header className="sticky top-0 z-40 bg-card/95 backdrop-blur-lg border-b border-border px-4 py-3">
        <div className="flex items-center justify-between mb-3">
          <h1 className="text-2xl font-bold">whyachat</h1>
          <div className="flex items-center gap-1">
            <button onClick={() => setComposeOpen(true)} className="p-2 rounded-full hover:bg-muted transition" aria-label="Buat chat baru">
              <MessageSquarePlus size={22} />
            </button>
            <button onClick={() => setMenuOpen(true)} className="p-2 rounded-full hover:bg-muted transition" aria-label="Menu">
              <MoreVertical size={22} />
            </button>
          </div>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari chat"
            className="w-full pl-11 pr-4 py-2.5 rounded-full bg-muted border-none focus:outline-none focus:ring-2 focus:ring-primary/30 text-sm transition"
          />
        </div>
      </header>

      {loaded && rows.length === 0 && (
        <div className="flex-1 flex flex-col items-center justify-center text-center px-8 py-20 wa-fade">
          <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center mb-4">
            <MessageSquarePlus size={34} className="text-primary" />
          </div>
          <h2 className="font-semibold text-lg">Belum ada chat</h2>
          <p className="text-sm text-muted-foreground mt-1">Tambahkan kontak dengan username mereka untuk mulai mengobrol.</p>
          <button onClick={() => openCreate("contact")} className="mt-5 px-5 py-2.5 rounded-full bg-primary text-primary-foreground font-semibold transition active:scale-95">
            Tambah kontak
          </button>
        </div>
      )}

      {filtered.length > 0 && (
        <div className="flex-1">
          {filtered.map((r, i) => (
            <div
              key={r.id}
              role="link"
              tabIndex={0}
              onClick={() => router.push(`/chat/${r.id}`)}
              onKeyDown={(e) => e.key === "Enter" && router.push(`/chat/${r.id}`)}
              className="wa-tile w-full flex items-center gap-3 px-4 py-3 hover:bg-muted/50 transition active:bg-muted cursor-pointer"
              style={{ animationDelay: `${Math.min(i, 12) * 35}ms` }}
            >
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  if (r.type === "private" && r.other) setProfile({ profile: r.other, row: r });
                  else router.push(`/chat/${r.id}/info`);
                }}
                className="w-12 h-12 rounded-full bg-muted flex items-center justify-center shrink-0 overflow-hidden transition active:scale-95"
                aria-label="Lihat profil"
              >
                {r.avatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.avatar} alt="" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-lg font-semibold text-muted-foreground">{initialOf(r.title)}</span>
                )}
              </button>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold truncate">{r.title}</h3>
                  <span className="text-xs text-muted-foreground shrink-0">{r.last ? fmtTime(r.last.created_at) : ""}</span>
                </div>
                <div className="flex items-center justify-between gap-2 mt-0.5">
                  <p className="text-sm text-muted-foreground truncate">{previewText(r.last)}</p>
                  {r.unread > 0 && (
                    <span className={cn("text-xs font-bold rounded-full min-w-[20px] h-5 flex items-center justify-center px-1.5 transition", r.muted ? "bg-muted-foreground/40 text-card" : "bg-primary text-primary-foreground")}>
                      {r.unread}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <MenuPopover open={menuOpen} onClose={() => setMenuOpen(false)} items={menuItems} />

      <ActionSheet
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        title="Mulai baru"
        actions={[
          { label: "Tambah kontak", icon: UserPlus, onSelect: () => openCreate("contact") },
          { label: "Buat grup", icon: Users, onSelect: () => openCreate("group") },
          { label: "Buat saluran", icon: Megaphone, onSelect: () => openCreate("channel") },
        ]}
      />

      <CreateSheet open={!!createMode} mode={createMode} onClose={() => setCreateMode(null)} />

      <ProfilePopup
        open={!!profile}
        onClose={() => setProfile(null)}
        profile={profile?.profile ?? null}
        convId={profile?.row.id ?? null}
        muted={profile?.row.muted ?? false}
        onMutedChange={() => load()}
      />
    </div>
  );
}
