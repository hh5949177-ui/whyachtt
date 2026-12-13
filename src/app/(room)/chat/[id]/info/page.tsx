"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Camera, Pencil, UserPlus, MessageCircle, Phone, Video, BellOff, Bell, LogOut, Flag, Shield, UserMinus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ActionSheet, Sheet } from "@/components/Sheet";
import ProfilePopup from "@/components/ProfilePopup";
import Switch from "@/components/Switch";
import { toast } from "@/components/Toaster";
import {
  ROLE_LABEL,
  addMembers,
  displayName,
  findUserByUsername,
  getMyId,
  initialOf,
  loadConversation,
  loadMembers,
  logCall,
  publicUrl,
  setMuted,
  uploadFile,
  type Profile,
} from "@/lib/chat";
import { cn } from "@/lib/utils";

type MemberRow = { user_id: string; role: string; profile: Profile };

const inputCls =
  "w-full px-4 py-3 rounded-xl bg-muted border border-border focus:outline-none focus:ring-2 focus:ring-primary/50 transition";

export default function ChatInfoPage() {
  const params = useParams();
  const router = useRouter();
  const convId = String(params.id);

  const [me, setMe] = useState<string | null>(null);
  const [conv, setConv] = useState<any>(null);
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [muted, setMutedState] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [target, setTarget] = useState<MemberRow | null>(null);
  const [profileTarget, setProfileTarget] = useState<Profile | null>(null);

  const load = useCallback(async () => {
    const myId = await getMyId();
    setMe(myId);
    setConv(await loadConversation(convId));
    setMembers(await loadMembers(convId));
    const { data } = await createClient()
      .from("conversation_members")
      .select("muted")
      .eq("conversation_id", convId)
      .eq("user_id", myId ?? "")
      .maybeSingle();
    setMutedState(!!data?.muted);
  }, [convId]);

  useEffect(() => {
    load();
  }, [load]);

  const isPrivate = conv?.type === "private";
  const isChannel = conv?.type === "channel";
  const label = isChannel ? "saluran" : "grup";
  const mine = members.find((m) => m.user_id === me);
  const isOwner = mine?.role === "owner";
  const canManage = isOwner || mine?.role === "admin";
  const other = members.find((m) => m.user_id !== me)?.profile ?? null;
  const title = isPrivate ? displayName(other) : conv?.name ?? "";
  const avatar = isPrivate ? other?.avatar_url : conv?.avatar_url;

  const toggleMute = async () => {
    const next = !muted;
    await setMuted(convId, next);
    setMutedState(next);
    toast(next ? "Notifikasi dibisukan" : "Notifikasi diaktifkan");
  };

  const setRole = async (userId: string, role: "admin" | "member") => {
    const { error } = await createClient()
      .from("conversation_members")
      .update({ role })
      .eq("conversation_id", convId)
      .eq("user_id", userId);
    if (error) return toast(error.message);
    toast(role === "admin" ? "Dijadikan admin" : "Diturunkan jadi anggota");
    load();
  };

  const removeMember = async (userId: string) => {
    const { error } = await createClient()
      .from("conversation_members")
      .delete()
      .eq("conversation_id", convId)
      .eq("user_id", userId);
    if (error) return toast(error.message);
    toast("Anggota dikeluarkan");
    load();
  };

  const leave = async () => {
    if (!me) return;
    const { error } = await createClient()
      .from("conversation_members")
      .delete()
      .eq("conversation_id", convId)
      .eq("user_id", me);
    if (error) return toast(error.message);
    router.push("/chat");
    router.refresh();
  };

  const reportChat = async () => {
    if (!me || !other) return;
    await createClient().from("reports").insert({
      reporter_id: me,
      profile_id: other.id,
      conversation_id: convId,
      reason: "Dilaporkan dari info chat",
    });
    toast("Pengguna dilaporkan. Terima kasih.");
  };

  const dial = async (type: "voice" | "video") => {
    if (!other) return;
    await logCall(other.id, type);
    toast("Panggilan real-time belum aktif. Riwayat panggilan sudah dicatat.");
  };

  const onMemberTap = (m: MemberRow) => {
    if (m.user_id === me) return;
    if (canManage && m.role !== "owner" && (isOwner || m.role === "member")) return setTarget(m);
    setProfileTarget(m.profile);
  };

  const targetActions = [] as { label: string; icon: any; onSelect: () => void; danger?: boolean }[];
  if (target) {
    targetActions.push({ label: "Lihat profil", icon: MessageCircle, onSelect: () => setProfileTarget(target.profile) });
    if (isOwner && target.role === "member") {
      targetActions.push({ label: "Jadikan admin", icon: Shield, onSelect: () => setRole(target.user_id, "admin") });
    }
    if (isOwner && target.role === "admin") {
      targetActions.push({ label: "Turunkan jadi anggota", icon: UserMinus, onSelect: () => setRole(target.user_id, "member") });
    }
    targetActions.push({
      label: `Keluarkan dari ${label}`,
      icon: UserMinus,
      danger: true,
      onSelect: () => removeMember(target.user_id),
    });
  }

  return (
    <div className="flex flex-col h-full bg-background">
      <header className="bg-card/95 backdrop-blur-lg border-b border-border px-2 py-2 flex items-center gap-2">
        <button onClick={() => router.push(`/chat/${convId}`)} className="p-2 rounded-full hover:bg-muted transition" aria-label="Kembali">
          <ArrowLeft size={22} />
        </button>
        <h1 className="font-semibold">Info {conv ? (isPrivate ? "kontak" : label) : ""}</h1>
      </header>

      <div className="flex-1 overflow-y-auto pb-10">
        <div className="flex flex-col items-center text-center px-6 pt-8 pb-6 wa-fade">
          <div className="relative w-28 h-28 rounded-full bg-muted border border-border overflow-hidden flex items-center justify-center">
            {avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatar} alt="" className="w-full h-full object-cover" />
            ) : (
              <span className="text-4xl font-semibold text-muted-foreground">{initialOf(title)}</span>
            )}
          </div>
          <h2 className="mt-4 text-2xl font-bold">{title}</h2>
          {isPrivate && other?.username && <p className="text-sm text-muted-foreground">@{other.username}</p>}
          {isPrivate && (other?.status_message || other?.bio) && (
            <p className="mt-2 text-sm text-muted-foreground">{other?.status_message || other?.bio}</p>
          )}
          {!isPrivate && conv?.description && <p className="mt-2 text-sm text-muted-foreground whitespace-pre-wrap">{conv.description}</p>}
          {!isPrivate && <p className="mt-1 text-xs text-muted-foreground">{members.length} anggota</p>}
          {!isPrivate && canManage && (
            <button onClick={() => setEditOpen(true)} className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-muted hover:bg-muted/70 text-sm font-medium transition">
              <Pencil size={16} /> Edit {label}
            </button>
          )}
        </div>

        {isPrivate ? (
          <div className="px-4 grid grid-cols-3 gap-2 mb-5">
            {[
              { label: "Chat", icon: MessageCircle, onClick: () => router.push(`/chat/${convId}`) },
              { label: "Suara", icon: Phone, onClick: () => dial("voice") },
              { label: "Video", icon: Video, onClick: () => dial("video") },
            ].map((b, i) => {
              const Icon = b.icon;
              return (
                <button key={b.label} onClick={b.onClick} className="wa-tile flex flex-col items-center gap-1.5 py-3.5 rounded-2xl bg-muted hover:bg-muted/70 transition active:scale-95" style={{ animationDelay: `${i * 50}ms` }}>
                  <Icon size={22} className="text-primary" />
                  <span className="text-xs font-medium">{b.label}</span>
                </button>
              );
            })}
          </div>
        ) : null}

        <div className="mx-4 rounded-2xl bg-muted/50 divide-y divide-border overflow-hidden">
          <div className="flex items-center gap-3 px-4 py-3.5">
            {muted ? <BellOff size={20} className="text-primary" /> : <Bell size={20} className="text-primary" />}
            <span className="flex-1">Bisukan notifikasi</span>
            <Switch on={muted} onChange={toggleMute} />
          </div>
          {!isPrivate && canManage && (
            <button onClick={() => setAddOpen(true)} className="w-full flex items-center gap-3 px-4 py-3.5 hover:bg-muted transition text-left">
              <UserPlus size={20} className="text-primary" />
              <span>Tambah anggota</span>
            </button>
          )}
          {isPrivate && (
            <button onClick={reportChat} className="w-full flex items-center gap-3 px-4 py-3.5 hover:bg-muted transition text-left text-danger">
              <Flag size={20} />
              <span>Laporkan {title}</span>
            </button>
          )}
        </div>

        {!isPrivate && (
          <div className="mt-6">
            <p className="px-5 pb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{members.length} anggota</p>
            <div className="mx-4 rounded-2xl bg-muted/50 divide-y divide-border overflow-hidden">
              {members.map((m, i) => {
                const name = m.user_id === me ? "Kamu" : displayName(m.profile);
                return (
                  <button
                    key={m.user_id}
                    onClick={() => onMemberTap(m)}
                    className="wa-tile w-full flex items-center gap-3 px-4 py-3 hover:bg-muted transition text-left"
                    style={{ animationDelay: `${i * 30}ms` }}
                  >
                    <div className="w-10 h-10 rounded-full bg-card border border-border overflow-hidden flex items-center justify-center font-semibold shrink-0">
                      {m.profile.avatar_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={m.profile.avatar_url} alt="" className="w-full h-full object-cover" />
                      ) : (
                        initialOf(displayName(m.profile))
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{name}</p>
                      {m.profile.username && <p className="text-xs text-muted-foreground truncate">@{m.profile.username}</p>}
                    </div>
                    {m.role !== "member" && (
                      <span className={cn("text-[11px] px-2 py-0.5 rounded-full border", m.role === "owner" ? "border-amber-400 text-amber-400" : "border-primary text-primary")}>
                        {ROLE_LABEL[m.role]}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {!isPrivate && (
          <div className="px-4 mt-6">
            <button onClick={() => setLeaveOpen(true)} className="w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl bg-danger/10 text-danger font-semibold hover:bg-danger/20 transition">
              <LogOut size={20} />
              Keluar dari {label}
            </button>
          </div>
        )}
      </div>

      <EditInfoSheet
        open={editOpen}
        onClose={() => setEditOpen(false)}
        convId={convId}
        ownerId={me}
        name={conv?.name ?? ""}
        description={conv?.description ?? ""}
        label={label}
        onSaved={() => {
          setEditOpen(false);
          load();
        }}
      />

      <AddMemberSheet
        open={addOpen}
        onClose={() => setAddOpen(false)}
        convId={convId}
        onAdded={() => load()}
      />

      <ActionSheet
        open={!!target}
        onClose={() => setTarget(null)}
        title={target ? displayName(target.profile) : ""}
        actions={targetActions}
      />

      <ActionSheet
        open={leaveOpen}
        onClose={() => setLeaveOpen(false)}
        title={`Keluar dari ${label}?`}
        actions={[{ label: "Keluar", icon: LogOut, danger: true, onSelect: leave }]}
      />

      <ProfilePopup open={!!profileTarget} onClose={() => setProfileTarget(null)} profile={profileTarget} />
    </div>
  );
}

function EditInfoSheet({
  open,
  onClose,
  convId,
  ownerId,
  name,
  description,
  label,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  convId: string;
  ownerId: string | null;
  name: string;
  description: string;
  label: string;
  onSaved: () => void;
}) {
  const [n, setN] = useState(name);
  const [d, setD] = useState(description);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setN(name);
      setD(description);
      setFile(null);
      setPreview(null);
    }
  }, [open, name, description]);

  const save = async () => {
    if (!n.trim()) return toast("Nama wajib diisi");
    setBusy(true);
    try {
      const patch: Record<string, any> = { name: n.trim(), description: d.trim() || null };
      if (file && ownerId) {
        const path = await uploadFile("avatars", `conv/${ownerId}`, file, file.name);
        patch.avatar_url = publicUrl("avatars", path);
      }
      const { error } = await createClient().from("conversations").update(patch).eq("id", convId);
      if (error) throw error;
      toast(`Info ${label} disimpan`);
      onSaved();
    } catch (e: any) {
      toast(e?.message ?? "Gagal menyimpan");
    }
    setBusy(false);
  };

  return (
    <Sheet open={open} onClose={onClose} title={`Edit ${label}`}>
      <div className="space-y-4">
        <div className="flex justify-center">
          <label className="relative w-24 h-24 rounded-full bg-muted border border-border overflow-hidden cursor-pointer flex items-center justify-center">
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="" className="w-full h-full object-cover" />
            ) : (
              <Camera size={26} className="text-muted-foreground" />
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
        </div>
        <input value={n} onChange={(e) => setN(e.target.value)} placeholder="Nama" maxLength={60} className={inputCls} />
        <textarea value={d} onChange={(e) => setD(e.target.value)} placeholder="Deskripsi" rows={3} maxLength={300} className={inputCls + " resize-none"} />
        <button onClick={save} disabled={busy} className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-semibold disabled:opacity-50 transition">
          {busy ? "Menyimpan…" : "Simpan"}
        </button>
      </div>
    </Sheet>
  );
}

function AddMemberSheet({
  open,
  onClose,
  convId,
  onAdded,
}: {
  open: boolean;
  onClose: () => void;
  convId: string;
  onAdded: () => void;
}) {
  const [username, setUsername] = useState("");
  const [busy, setBusy] = useState(false);

  const add = async () => {
    setBusy(true);
    const p = await findUserByUsername(username);
    if (!p) {
      toast("Username tidak ditemukan");
    } else {
      try {
        await addMembers(convId, [p.id]);
        toast(`${displayName(p)} ditambahkan`);
        setUsername("");
        onAdded();
        onClose();
      } catch (e: any) {
        toast(e?.message ?? "Gagal menambahkan");
      }
    }
    setBusy(false);
  };

  return (
    <Sheet open={open} onClose={onClose} title="Tambah anggota">
      <div className="space-y-4">
        <input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="@username"
          className={inputCls}
          onKeyDown={(e) => e.key === "Enter" && add()}
        />
        <button onClick={add} disabled={busy || !username.trim()} className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-semibold disabled:opacity-50 transition">
          {busy ? "Menambahkan…" : "Tambahkan"}
        </button>
      </div>
    </Sheet>
  );
}
