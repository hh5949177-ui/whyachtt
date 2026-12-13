"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Plus, MoreVertical, X, Trash2, Camera, Send } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Sheet, ActionSheet } from "@/components/Sheet";
import MenuPopover, { type MenuItem } from "@/components/MenuPopover";
import { toast } from "@/components/Toaster";
import { displayName, getMyId, initialOf, signedUrl, uploadFile, type Profile } from "@/lib/chat";
import { cn } from "@/lib/utils";

interface StatusItem {
  id: string;
  user_id: string;
  content: string | null;
  media_url: string | null;
  media_type: string | null;
  created_at: string;
  profiles: Profile | null;
}

const inputCls =
  "w-full px-4 py-3 rounded-xl bg-muted border border-border focus:outline-none focus:ring-2 focus:ring-primary/50 transition";

export default function StatusPage() {
  const [me, setMe] = useState<string | null>(null);
  const [items, setItems] = useState<StatusItem[]>([]);
  const [composeOpen, setComposeOpen] = useState(false);
  const [viewing, setViewing] = useState<{ userId: string; index: number } | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const load = useCallback(async () => {
    const myId = await getMyId();
    setMe(myId);
    const { data } = await createClient()
      .from("statuses")
      .select("id, user_id, content, media_url, media_type, created_at, profiles(id, username, display_name, avatar_url, bio, status_message)")
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: true });
    setItems(((data ?? []) as any[]) as StatusItem[]);
  }, []);

  useEffect(() => {
    load();
    const sb = createClient();
    const ch = sb
      .channel("status-list")
      .on("postgres_changes", { event: "*", schema: "public", table: "statuses" }, () => load())
      .subscribe();
    return () => {
      sb.removeChannel(ch);
    };
  }, [load]);

  // Kelompokkan status per pengguna, milik sendiri ditaruh paling depan
  const groups = useMemo(() => {
    const map = new Map<string, StatusItem[]>();
    items.forEach((s) => map.set(s.user_id, [...(map.get(s.user_id) ?? []), s]));
    return Array.from(map.entries())
      .map(([userId, list]) => ({ userId, list, profile: list[0].profiles }))
      .sort((a, b) => (a.userId === me ? -1 : b.userId === me ? 1 : 0));
  }, [items, me]);

  const mine = groups.find((g) => g.userId === me);
  const others = groups.filter((g) => g.userId !== me);

  const clearMine = async () => {
    const sb = createClient();
    const list = items.filter((s) => s.user_id === me);
    const paths = list.map((s) => s.media_url).filter((p): p is string => !!p && !p.startsWith("http"));
    if (paths.length) await sb.storage.from("statuses").remove(paths);
    const { error } = await sb.from("statuses").delete().eq("user_id", me ?? "");
    if (error) return toast(error.message);
    toast("Semua status kamu dihapus");
    load();
  };

  const menuItems: MenuItem[] = [
    { label: "Hapus semua status saya", icon: Trash2, onSelect: () => setConfirmClear(true), danger: true },
  ];

  return (
    <div className="flex flex-col min-h-full">
      <header className="sticky top-0 z-40 bg-card/95 backdrop-blur-lg border-b border-border px-4 py-3 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Status</h1>
        <button onClick={() => setMenuOpen(true)} className="p-2 rounded-full hover:bg-muted transition" aria-label="Menu">
          <MoreVertical size={22} />
        </button>
      </header>

      <div className="px-2 py-2">
        <button onClick={() => setComposeOpen(true)} className="w-full flex items-center gap-3 px-2 py-3 rounded-xl hover:bg-muted/60 transition text-left">
          <div className="relative w-14 h-14 rounded-full bg-muted border border-border flex items-center justify-center overflow-hidden shrink-0">
            {mine?.profile?.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={mine.profile.avatar_url} alt="" className="w-full h-full object-cover" />
            ) : (
              <span className="text-lg font-semibold text-muted-foreground">{initialOf("Saya")}</span>
            )}
            <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center border-2 border-background">
              <Plus size={14} />
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold">Status saya</p>
            <p className="text-sm text-muted-foreground truncate">{mine ? `${mine.list.length} pembaruan` : "Ketuk untuk menambahkan status"}</p>
          </div>
        </button>

        {mine && (
          <button onClick={() => setViewing({ userId: mine.userId, index: 0 })} className="w-full flex items-center gap-3 px-2 py-2 rounded-xl hover:bg-muted/60 transition text-left">
            <span className="w-14 h-14 rounded-full p-[3px] bg-gradient-to-tr from-white/80 to-white/20 shrink-0">
              <span className="block w-full h-full rounded-full bg-background" />
            </span>
            <span className="text-sm text-muted-foreground">Lihat pembaruan saya</span>
          </button>
        )}
      </div>

      {others.length > 0 && (
        <>
          <p className="px-5 pt-3 pb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Pembaruan terbaru</p>
          {others.map((g, i) => (
            <button
              key={g.userId}
              onClick={() => setViewing({ userId: g.userId, index: 0 })}
              className="wa-tile w-full flex items-center gap-3 px-4 py-3 hover:bg-muted/50 transition text-left"
              style={{ animationDelay: `${i * 40}ms` }}
            >
              <span className="w-14 h-14 rounded-full p-[3px] bg-gradient-to-tr from-white to-white/30 shrink-0">
                <span className="w-full h-full rounded-full bg-background flex items-center justify-center overflow-hidden">
                  {g.profile?.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={g.profile.avatar_url} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <span className="font-semibold text-muted-foreground">{initialOf(displayName(g.profile))}</span>
                  )}
                </span>
              </span>
              <div className="flex-1 min-w-0">
                <p className="font-semibold truncate">{displayName(g.profile)}</p>
                <p className="text-xs text-muted-foreground">{g.list.length} pembaruan</p>
              </div>
            </button>
          ))}
        </>
      )}

      {groups.length === 0 && (
        <div className="flex-1 flex flex-col items-center justify-center text-center px-8 py-16 wa-fade">
          <p className="text-sm text-muted-foreground">Belum ada status. Bagikan status pertamamu — status akan hilang otomatis setelah 24 jam.</p>
        </div>
      )}

      <button
        onClick={() => setComposeOpen(true)}
        className="fixed bottom-24 right-5 z-30 w-14 h-14 rounded-full bg-primary text-primary-foreground shadow-2xl flex items-center justify-center transition active:scale-90"
        aria-label="Tambah status"
      >
        <Camera size={22} />
      </button>

      <ComposeStatus open={composeOpen} onClose={() => setComposeOpen(false)} me={me} onPosted={() => { setComposeOpen(false); load(); }} />

      {viewing && (
        <Viewer
          items={groups.find((g) => g.userId === viewing.userId)?.list ?? []}
          start={viewing.index}
          me={me}
          onClose={() => setViewing(null)}
          onDeleted={() => {
            setViewing(null);
            load();
          }}
        />
      )}

      <MenuPopover open={menuOpen} onClose={() => setMenuOpen(false)} items={menuItems} />
      <ActionSheet
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        title="Hapus semua status kamu?"
        actions={[{ label: "Hapus semua", icon: Trash2, danger: true, onSelect: clearMine }]}
      />
    </div>
  );
}

function ComposeStatus({ open, onClose, me, onPosted }: { open: boolean; onClose: () => void; me: string | null; onPosted: () => void }) {
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) {
      setText("");
      setFile(null);
      setPreview(null);
    }
  }, [open]);

  const post = async () => {
    if (!me || (!text.trim() && !file)) return;
    setBusy(true);
    try {
      let media_url: string | null = null;
      if (file) media_url = await uploadFile("statuses", me, file, file.name);
      const { error } = await createClient().from("statuses").insert({
        user_id: me,
        content: text.trim() || null,
        media_url,
        media_type: file ? "image" : "text",
      });
      if (error) throw error;
      toast("Status dibagikan");
      onPosted();
    } catch (e: any) {
      toast(e?.message ?? "Gagal membagikan status");
    }
    setBusy(false);
  };

  return (
    <Sheet open={open} onClose={onClose} title="Status baru">
      <div className="space-y-4">
        <label className="relative block w-full aspect-[4/3] rounded-2xl bg-muted border border-dashed border-border overflow-hidden cursor-pointer flex items-center justify-center">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="" className="w-full h-full object-cover" />
          ) : (
            <span className="flex flex-col items-center gap-2 text-muted-foreground text-sm">
              <Camera size={26} /> Tambah foto (opsional)
            </span>
          )}
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              setFile(f);
              setPreview(URL.createObjectURL(f));
            }}
          />
        </label>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={300} placeholder="Tulis status…" className={cn(inputCls, "resize-none")} />
        <button onClick={post} disabled={busy || (!text.trim() && !file)} className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-semibold flex items-center justify-center gap-2 disabled:opacity-50 transition">
          <Send size={18} /> {busy ? "Membagikan…" : "Bagikan"}
        </button>
      </div>
    </Sheet>
  );
}

function Viewer({
  items,
  start,
  me,
  onClose,
  onDeleted,
}: {
  items: StatusItem[];
  start: number;
  me: string | null;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [i, setI] = useState(start);
  const [url, setUrl] = useState<string | null>(null);
  const cur = items[i];

  useEffect(() => {
    let alive = true;
    if (cur?.media_url) signedUrl("statuses", cur.media_url).then((u) => alive && setUrl(u));
    else setUrl(null);
    return () => {
      alive = false;
    };
  }, [cur?.id, cur?.media_url]);

  useEffect(() => {
    if (!cur) return;
    const t = window.setTimeout(() => {
      if (i < items.length - 1) setI((v) => v + 1);
      else onClose();
    }, 5000);
    return () => window.clearTimeout(t);
  }, [i, cur, items.length, onClose]);

  if (!cur) return null;
  const owner = cur.profiles;

  const remove = async () => {
    const sb = createClient();
    if (cur.media_url && !cur.media_url.startsWith("http")) await sb.storage.from("statuses").remove([cur.media_url]);
    const { error } = await sb.from("statuses").delete().eq("id", cur.id);
    if (error) return toast(error.message);
    toast("Status dihapus");
    onDeleted();
  };

  return (
    <div className="fixed inset-0 z-[70] bg-black flex flex-col wa-fade">
      <div className="flex gap-1 px-3 pt-3">
        {items.map((it, idx) => (
          <div key={it.id} className="flex-1 h-0.5 rounded bg-white/25 overflow-hidden">
            {idx < i && <div className="h-full w-full bg-white" />}
            {idx === i && <div key={cur.id} className="h-full bg-white wa-progress" />}
          </div>
        ))}
      </div>

      <div className="flex items-center gap-3 px-4 py-3">
        <div className="w-9 h-9 rounded-full bg-white/10 overflow-hidden flex items-center justify-center text-sm font-semibold">
          {owner?.avatar_url ? <img src={owner.avatar_url} alt="" className="w-full h-full object-cover" /> : initialOf(displayName(owner))}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-white truncate">{cur.user_id === me ? "Status saya" : displayName(owner)}</p>
          <p className="text-xs text-white/60">{new Date(cur.created_at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}</p>
        </div>
        {cur.user_id === me && (
          <button onClick={remove} className="p-2 rounded-full text-white hover:bg-white/10" aria-label="Hapus status">
            <Trash2 size={20} />
          </button>
        )}
        <button onClick={onClose} className="p-2 rounded-full text-white hover:bg-white/10" aria-label="Tutup">
          <X size={22} />
        </button>
      </div>

      <div className="flex-1 relative flex items-center justify-center px-4 pb-8">
        {url && <img src={url} alt="" className="max-h-full max-w-full object-contain rounded-2xl" />}
        {cur.content && (
          <p className={cn("text-center text-white text-xl font-medium whitespace-pre-wrap break-words max-w-md", url ? "absolute bottom-6 left-4 right-4 bg-black/50 rounded-2xl p-4 text-base" : "")}>
            {cur.content}
          </p>
        )}
        <button className="absolute inset-y-0 left-0 w-1/3" onClick={() => setI((v) => Math.max(0, v - 1))} aria-label="Sebelumnya" />
        <button className="absolute inset-y-0 right-0 w-2/3" onClick={() => (i < items.length - 1 ? setI((v) => v + 1) : onClose())} aria-label="Berikutnya" />
      </div>
    </div>
  );
}
