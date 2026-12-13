"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Phone, Video, PhoneIncoming, PhoneOutgoing, PhoneMissed, MoreVertical, Trash2, Filter, MessageSquarePlus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import MenuPopover, { type MenuItem } from "@/components/MenuPopover";
import { ActionSheet } from "@/components/Sheet";
import { toast } from "@/components/Toaster";
import { displayName, fmtDuration, getMyId, initialOf, logCall, type Profile } from "@/lib/chat";
import { cn } from "@/lib/utils";

interface CallItem {
  id: string;
  caller_id: string;
  receiver_id: string;
  type: "voice" | "video";
  duration: number | null;
  created_at: string;
}

function fmtWhen(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

export default function CallsPage() {
  const router = useRouter();
  const [me, setMe] = useState<string | null>(null);
  const [calls, setCalls] = useState<CallItem[]>([]);
  const [people, setPeople] = useState<Record<string, Profile>>({});
  const [missedOnly, setMissedOnly] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const load = useCallback(async () => {
    const sb = createClient();
    const myId = await getMyId();
    setMe(myId);
    if (!myId) return;
    const { data: hid } = await sb.from("call_hidden").select("call_id").eq("user_id", myId);
    const hidden = new Set((hid ?? []).map((h: any) => h.call_id));
    const { data } = await sb
      .from("calls")
      .select("*")
      .or(`caller_id.eq.${myId},receiver_id.eq.${myId}`)
      .order("created_at", { ascending: false })
      .limit(200);
    const list = ((data ?? []) as CallItem[]).filter((c) => !hidden.has(c.id));
    setCalls(list);

    const ids = Array.from(new Set(list.map((c) => (c.caller_id === myId ? c.receiver_id : c.caller_id))));
    if (ids.length) {
      const { data: profs } = await sb
        .from("profiles")
        .select("id, username, display_name, avatar_url, bio, status_message")
        .in("id", ids);
      const map: Record<string, Profile> = {};
      ((profs ?? []) as Profile[]).forEach((p) => (map[p.id] = p));
      setPeople(map);
    }
  }, []);

  useEffect(() => {
    load();
    const sb = createClient();
    const ch = sb
      .channel("calls-list")
      .on("postgres_changes", { event: "*", schema: "public", table: "calls" }, () => load())
      .subscribe();
    return () => {
      sb.removeChannel(ch);
    };
  }, [load]);

  const otherOf = (c: CallItem) => (c.caller_id === me ? c.receiver_id : c.caller_id);
  const isMissed = (c: CallItem) => c.receiver_id === me && !c.duration;

  const hideOne = async (c: CallItem) => {
    if (!me) return;
    const { error } = await createClient().from("call_hidden").insert({ call_id: c.id, user_id: me });
    if (error) return toast(error.message);
    setCalls((prev) => prev.filter((x) => x.id !== c.id));
  };

  const clearAll = async () => {
    if (!me || !calls.length) return;
    const { error } = await createClient()
      .from("call_hidden")
      .upsert(calls.map((c) => ({ call_id: c.id, user_id: me })), { onConflict: "call_id,user_id", ignoreDuplicates: true });
    if (error) return toast(error.message);
    setCalls([]);
    toast("Log riwayat panggilan dibersihkan");
  };

  const redial = async (c: CallItem) => {
    await logCall(otherOf(c), c.type);
    toast("Panggilan real-time belum aktif. Riwayat panggilan sudah dicatat.");
  };

  const menuItems: MenuItem[] = [
    {
      label: missedOnly ? "Tampilkan semua" : "Hanya terlewat",
      icon: Filter,
      onSelect: () => setMissedOnly((v) => !v),
    },
    { label: "Mulai panggilan baru", icon: MessageSquarePlus, onSelect: () => router.push("/chat") },
    { label: "Bersihkan log riwayat", icon: Trash2, onSelect: () => setConfirmClear(true), danger: true },
  ];

  const shown = missedOnly ? calls.filter(isMissed) : calls;

  return (
    <div className="flex flex-col min-h-full">
      <header className="sticky top-0 z-40 bg-card/95 backdrop-blur-lg border-b border-border px-4 py-3 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Panggilan</h1>
          {missedOnly && <p className="text-xs text-primary">Menampilkan panggilan terlewat</p>}
        </div>
        <button onClick={() => setMenuOpen(true)} className="p-2 rounded-full hover:bg-muted transition" aria-label="Menu">
          <MoreVertical size={22} />
        </button>
      </header>

      {shown.length === 0 && (
        <div className="flex-1 flex flex-col items-center justify-center text-center px-8 py-20 wa-fade">
          <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center mb-4">
            <Phone size={32} className="text-primary" />
          </div>
          <h2 className="font-semibold text-lg">{missedOnly ? "Tidak ada panggilan terlewat" : "Belum ada riwayat panggilan"}</h2>
          <p className="text-sm text-muted-foreground mt-1">Panggilan dari chat pribadi akan muncul di sini.</p>
        </div>
      )}

      <div>
        {shown.map((c, i) => {
          const other = otherOf(c);
          const p = people[other];
          const name = displayName(p);
          const outgoing = c.caller_id === me;
          const missed = isMissed(c);
          const Arrow = missed ? PhoneMissed : outgoing ? PhoneOutgoing : PhoneIncoming;
          const TypeIcon = c.type === "video" ? Video : Phone;
          return (
            <div
              key={c.id}
              className="wa-tile flex items-center gap-3 px-4 py-3 hover:bg-muted/50 transition"
              style={{ animationDelay: `${Math.min(i, 12) * 35}ms` }}
            >
              <button onClick={() => redial(c)} className="flex-1 min-w-0 flex items-center gap-3 text-left">
                <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center overflow-hidden shrink-0 font-semibold">
                  {p?.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.avatar_url} alt="" className="w-full h-full object-cover" />
                  ) : (
                    initialOf(name)
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className={cn("font-semibold truncate", missed && "text-danger")}>{name}</p>
                  <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <Arrow size={13} className={missed ? "text-danger" : "text-primary"} />
                    {fmtWhen(c.created_at)}
                    {c.duration ? ` · ${fmtDuration(c.duration)}` : ""}
                  </p>
                </div>
                <TypeIcon size={20} className="text-muted-foreground shrink-0" />
              </button>
              <button onClick={() => hideOne(c)} className="p-2 rounded-full text-muted-foreground hover:text-danger hover:bg-muted transition" aria-label="Hapus dari riwayat">
                <Trash2 size={18} />
              </button>
            </div>
          );
        })}
      </div>

      <MenuPopover open={menuOpen} onClose={() => setMenuOpen(false)} items={menuItems} />
      <ActionSheet
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        title="Bersihkan semua riwayat panggilan?"
        actions={[{ label: "Bersihkan", icon: Trash2, danger: true, onSelect: clearAll }]}
      />
    </div>
  );
}
