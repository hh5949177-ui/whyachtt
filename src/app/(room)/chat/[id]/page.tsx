"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Phone, Video, MoreVertical, Trash2, Info, Bell, BellOff } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ActionSheet } from "@/components/Sheet";
import MenuPopover, { type MenuItem } from "@/components/MenuPopover";
import ProfilePopup from "@/components/ProfilePopup";
import { toast } from "@/components/Toaster";
import MessageBubble, { type Reaction } from "@/components/room/MessageBubble";
import ContextMenu, { type MsgAction } from "@/components/room/ContextMenu";
import Composer from "@/components/room/Composer";
import ForwardSheet from "@/components/room/ForwardSheet";
import {
  dayLabel,
  displayName,
  getMyId,
  initialOf,
  loadConversation,
  loadMembers,
  logCall,
  markRead,
  setMuted,
  type Profile,
} from "@/lib/chat";

type MemberRow = { user_id: string; role: string; profile: Profile };

function previewOf(m: any): string {
  if (m.deleted_for_everyone) return "Pesan dihapus";
  switch (m.type) {
    case "text":
      return m.content ?? "";
    case "image":
      return "📷 Foto";
    case "video":
      return "🎥 Video";
    case "audio":
      return "🎤 Pesan suara";
    case "sticker":
      return "Stiker";
    default:
      return `📄 ${m.file_name ?? "Dokumen"}`;
  }
}

export default function ChatRoomPage() {
  const params = useParams();
  const router = useRouter();
  const convId = String(params.id);

  const [me, setMe] = useState<string | null>(null);
  const [conv, setConv] = useState<any>(null);
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [messages, setMessages] = useState<any[]>([]);
  const [reactRows, setReactRows] = useState<{ message_id: string; user_id: string; emoji: string }[]>([]);
  const [starred, setStarred] = useState<Set<string>>(new Set());
  const [muted, setMutedState] = useState(false);
  const [replyTo, setReplyTo] = useState<any | null>(null);
  const [menu, setMenu] = useState<{ msg: any; rect: DOMRect } | null>(null);
  const [deleteMsg, setDeleteMsg] = useState<any | null>(null);
  const [forwardMsg, setForwardMsg] = useState<any | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [optsOpen, setOptsOpen] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const isGroup = conv?.type !== "private";
  const other = members.find((m) => m.user_id !== me)?.profile ?? null;
  const title = conv ? (conv.type === "private" ? displayName(other) : conv.name || "Tanpa nama") : "";
  const avatar = conv ? (conv.type === "private" ? other?.avatar_url : conv.avatar_url) : null;
  const subtitle = !conv
    ? ""
    : conv.type === "private"
    ? other?.status_message || (other?.username ? `@${other.username}` : "")
    : conv.type === "channel"
    ? `${members.length} anggota saluran`
    : `${members.length} anggota`;

  const load = useCallback(async () => {
    const sb = createClient();
    const myId = await getMyId();
    setMe(myId);
    setConv(await loadConversation(convId));
    setMembers(await loadMembers(convId));

    const { data: mr } = await sb
      .from("conversation_members")
      .select("muted")
      .eq("conversation_id", convId)
      .eq("user_id", myId ?? "")
      .maybeSingle();
    setMutedState(!!mr?.muted);

    const { data: msgs } = await sb
      .from("messages")
      .select("*")
      .eq("conversation_id", convId)
      .order("created_at", { ascending: true })
      .limit(400);
    const all = (msgs ?? []) as any[];

    const { data: hid } = await sb.from("message_hidden").select("message_id").eq("user_id", myId ?? "");
    const hiddenIds = new Set((hid ?? []).map((h: any) => h.message_id));
    setMessages(all.filter((m) => !hiddenIds.has(m.id)));

    const ids = all.map((m) => m.id);
    if (ids.length) {
      const [{ data: rs }, { data: st }] = await Promise.all([
        sb.from("message_reactions").select("message_id, user_id, emoji").in("message_id", ids),
        sb.from("starred_messages").select("message_id").eq("user_id", myId ?? "").in("message_id", ids),
      ]);
      setReactRows((rs ?? []) as any[]);
      setStarred(new Set((st ?? []).map((s: any) => s.message_id)));
    } else {
      setReactRows([]);
      setStarred(new Set());
    }
  }, [convId]);

  useEffect(() => {
    load();
    const sb = createClient();
    const ch = sb
      .channel(`room-${convId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "messages", filter: `conversation_id=eq.${convId}` }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "message_reactions" }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "conversation_members", filter: `conversation_id=eq.${convId}` }, () => load())
      .subscribe();
    return () => {
      sb.removeChannel(ch);
    };
  }, [convId, load]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
    if (messages.length) markRead(convId);
  }, [messages.length, convId]);

  const reactionMap = useMemo(() => {
    const out: Record<string, Reaction[]> = {};
    reactRows.forEach((r) => {
      const list = (out[r.message_id] ??= []);
      let e = list.find((x) => x.emoji === r.emoji);
      if (!e) {
        e = { emoji: r.emoji, count: 0, mine: false };
        list.push(e);
      }
      e.count += 1;
      if (r.user_id === me) e.mine = true;
    });
    return out;
  }, [reactRows, me]);

  const memberById = useMemo(
    () => new Map<string, MemberRow>(members.map((m) => [m.user_id, m] as [string, MemberRow])),
    [members]
  );

  const handleReact = async (emoji: string) => {
    if (!menu || !me) return;
    const sb = createClient();
    const msgId = menu.msg.id;
    const existing = reactRows.find((r) => r.message_id === msgId && r.user_id === me);
    if (existing && existing.emoji === emoji) {
      await sb.from("message_reactions").delete().eq("message_id", msgId).eq("user_id", me);
    } else {
      await sb.from("message_reactions").upsert({ message_id: msgId, user_id: me, emoji }, { onConflict: "message_id,user_id" });
    }
    setMenu(null);
    load();
  };

  const handleAction = async (action: MsgAction) => {
    if (!menu || !me) return;
    const m = menu.msg;
    setMenu(null);
    const sb = createClient();
    switch (action) {
      case "reply":
        setReplyTo(m);
        break;
      case "forward":
        setForwardMsg(m);
        break;
      case "copy":
        await navigator.clipboard.writeText(m.content ?? "");
        toast("Pesan disalin");
        break;
      case "speak":
        if ("speechSynthesis" in window) {
          const u = new SpeechSynthesisUtterance(m.content ?? "");
          u.lang = "id-ID";
          window.speechSynthesis.cancel();
          window.speechSynthesis.speak(u);
        } else {
          toast("Browser ini tidak mendukung fitur ucapkan");
        }
        break;
      case "star":
        if (starred.has(m.id)) {
          await sb.from("starred_messages").delete().eq("message_id", m.id).eq("user_id", me);
          toast("Bintang dihapus");
        } else {
          await sb.from("starred_messages").insert({ message_id: m.id, user_id: me });
          toast("Pesan diberi bintang");
        }
        load();
        break;
      case "report":
        await sb.from("reports").insert({ reporter_id: me, message_id: m.id, conversation_id: convId, reason: "Pesan dilaporkan" });
        toast("Pesan dilaporkan. Terima kasih.");
        break;
      case "delete":
        setDeleteMsg(m);
        break;
    }
  };

  const deleteForMe = async (m: any) => {
    if (!me) return;
    const { error } = await createClient().from("message_hidden").insert({ message_id: m.id, user_id: me });
    if (error) return toast(error.message);
    setMessages((prev) => prev.filter((x) => x.id !== m.id));
  };

  const deleteForEveryone = async (m: any) => {
    const sb = createClient();
    const { error } = await sb
      .from("messages")
      .update({ deleted_for_everyone: true, content: null, file_url: null, file_name: null, file_size: null })
      .eq("id", m.id);
    if (error) return toast(error.message);
    if (m.file_url && !m.file_url.startsWith("http")) {
      await sb.storage.from("chat-files").remove([m.file_url]);
    }
    toast("Pesan dihapus untuk semua orang");
    load();
  };

  const clearChat = async () => {
    if (!me || !messages.length) return;
    const rows = messages.map((m) => ({ message_id: m.id, user_id: me }));
    const { error } = await createClient()
      .from("message_hidden")
      .upsert(rows, { onConflict: "message_id,user_id", ignoreDuplicates: true });
    if (error) return toast(error.message);
    toast("Chat dikosongkan untuk kamu");
    load();
  };

  const toggleMute = async () => {
    const next = !muted;
    await setMuted(convId, next);
    setMutedState(next);
    toast(next ? "Notifikasi dibisukan" : "Notifikasi diaktifkan");
  };

  const dial = async (type: "voice" | "video") => {
    if (!other) return;
    await logCall(other.id, type);
    toast("Panggilan real-time belum aktif. Riwayat panggilan sudah dicatat.");
  };

  const menuItems: MenuItem[] = [
    { label: "Info", icon: Info, onSelect: () => router.push(`/chat/${convId}/info`) },
    {
      label: muted ? "Aktifkan notifikasi" : "Bisukan notifikasi",
      icon: muted ? Bell : BellOff,
      onSelect: toggleMute,
    },
    { label: "Kosongkan chat", icon: Trash2, onSelect: clearChat, danger: true },
  ];

  const visible = messages;

  return (
    <div className="flex flex-col h-full bg-background">
      <header className="z-40 bg-card/95 backdrop-blur-lg border-b border-border px-2 py-2 flex items-center gap-1">
        <button onClick={() => router.push("/chat")} className="p-2 rounded-full hover:bg-muted transition" aria-label="Kembali">
          <ArrowLeft size={22} />
        </button>
        <button
          onClick={() => (isGroup ? router.push(`/chat/${convId}/info`) : setProfileOpen(true))}
          className="flex-1 min-w-0 flex items-center gap-3 text-left px-1 py-1 rounded-xl hover:bg-muted/50 transition"
        >
          <div className="w-10 h-10 rounded-full bg-muted overflow-hidden flex items-center justify-center font-semibold shrink-0">
            {avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatar} alt="" className="w-full h-full object-cover" />
            ) : (
              initialOf(title)
            )}
          </div>
          <div className="min-w-0">
            <h2 className="font-semibold truncate">{title}</h2>
            <p className="text-xs text-muted-foreground truncate">{subtitle}</p>
          </div>
        </button>
        {!isGroup && (
          <>
            <button onClick={() => dial("video")} className="p-2 rounded-full hover:bg-muted transition" aria-label="Video call">
              <Video size={20} />
            </button>
            <button onClick={() => dial("voice")} className="p-2 rounded-full hover:bg-muted transition" aria-label="Telepon suara">
              <Phone size={20} />
            </button>
          </>
        )}
        <button onClick={() => setOptsOpen(true)} className="p-2 rounded-full hover:bg-muted transition" aria-label="Menu">
          <MoreVertical size={20} />
        </button>
      </header>

      <div
        ref={listRef}
        className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5"
        style={{ background: "radial-gradient(circle at 50% 0%, rgba(255,255,255,0.05), transparent 60%)" }}
      >
        {visible.length === 0 && (
          <div className="h-full flex items-center justify-center">
            <p className="text-sm text-muted-foreground wa-fade">Belum ada pesan. Mulai percakapan!</p>
          </div>
        )}
        {visible.map((m, i) => {
          const prev = visible[i - 1];
          const mine = m.sender_id === me;
          const showDay = !prev || dayLabel(prev.created_at) !== dayLabel(m.created_at);
          const parent = m.reply_to ? visible.find((x) => x.id === m.reply_to) : null;
          const quoted = m.reply_to ? (parent ? previewOf(parent) : "Pesan") : null;
          const sender = memberById.get(m.sender_id)?.profile;
          return (
            <Fragment key={m.id}>
              {showDay && (
                <div className="flex justify-center my-3">
                  <span className="px-3 py-1 rounded-full bg-card/80 border border-border text-xs text-muted-foreground shadow wa-fade">
                    {dayLabel(m.created_at)}
                  </span>
                </div>
              )}
              <MessageBubble
                msg={m}
                mine={mine}
                showName={isGroup && (!prev || prev.sender_id !== m.sender_id || showDay)}
                senderName={displayName(sender)}
                quoted={quoted}
                reactions={reactionMap[m.id] ?? []}
                starred={starred.has(m.id)}
                selected={menu?.msg.id === m.id}
                onOpen={(rect, msg) => setMenu({ msg, rect })}
              />
            </Fragment>
          );
        })}
      </div>

      <Composer
        convId={convId}
        replyTo={replyTo}
        replyPreview={replyTo ? previewOf(replyTo) : null}
        onCancelReply={() => setReplyTo(null)}
        onSent={() => load()}
      />

      {menu && me && (
        <ContextMenu
          msg={menu.msg}
          rect={menu.rect}
          mine={menu.msg.sender_id === me}
          starred={starred.has(menu.msg.id)}
          onClose={() => setMenu(null)}
          onReact={handleReact}
          onAction={handleAction}
        />
      )}

      <ActionSheet
        open={!!deleteMsg}
        onClose={() => setDeleteMsg(null)}
        title="Hapus pesan"
        actions={[
          { label: "Hapus untuk saya", icon: Trash2, onSelect: () => deleteMsg && deleteForMe(deleteMsg) },
          ...(deleteMsg && deleteMsg.sender_id === me && !deleteMsg.deleted_for_everyone
            ? [{ label: "Hapus untuk semua orang", icon: Trash2, danger: true, onSelect: () => deleteForEveryone(deleteMsg) }]
            : []),
        ]}
      />

      <ForwardSheet open={!!forwardMsg} msg={forwardMsg} onClose={() => setForwardMsg(null)} />

      <ProfilePopup
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        profile={other}
        convId={convId}
        muted={muted}
        onMutedChange={setMutedState}
      />

      <MenuPopover open={optsOpen} onClose={() => setOptsOpen(false)} items={menuItems} />
    </div>
  );
}
