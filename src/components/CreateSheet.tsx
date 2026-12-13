"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, UserMinus } from "lucide-react";
import { Sheet } from "@/components/Sheet";
import { toast } from "@/components/Toaster";
import { createConversation, displayName, findUserByUsername, initialOf, startPrivateChat, type Profile } from "@/lib/chat";

export type CreateMode = "contact" | "group" | "channel";

const TITLE: Record<CreateMode, string> = {
  contact: "Tambah kontak",
  group: "Buat grup baru",
  channel: "Buat saluran baru",
};

const inputCls =
  "w-full px-4 py-3 rounded-xl bg-muted border border-border focus:outline-none focus:ring-2 focus:ring-primary/50 transition";

export default function CreateSheet({
  open,
  mode,
  onClose,
}: {
  open: boolean;
  mode: CreateMode | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [avatar, setAvatar] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [members, setMembers] = useState<Profile[]>([]);
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setUsername("");
    setName("");
    setDescription("");
    setAvatar(null);
    setPreview(null);
    setMembers([]);
  };

  const close = () => {
    onClose();
    window.setTimeout(reset, 300);
  };

  const pickAvatar = (file: File | undefined) => {
    if (!file) return;
    setAvatar(file);
    setPreview(URL.createObjectURL(file));
  };

  const addMember = async () => {
    const p = await findUserByUsername(username);
    if (!p) return toast("Username tidak ditemukan");
    if (members.some((m) => m.id === p.id)) return toast("Sudah ada di daftar");
    setMembers((prev) => [...prev, p]);
    setUsername("");
  };

  const submit = async () => {
    if (!mode) return;
    setBusy(true);
    try {
      if (mode === "contact") {
        const p = await findUserByUsername(username);
        if (!p) {
          toast("Pengguna tidak ditemukan. Cek lagi username-nya.");
          setBusy(false);
          return;
        }
        const id = await startPrivateChat(p.id);
        close();
        router.push(`/chat/${id}`);
        return;
      }
      if (!name.trim()) {
        toast("Nama wajib diisi");
        setBusy(false);
        return;
      }
      const id = await createConversation({
        type: mode === "group" ? "group" : "channel",
        name,
        description,
        avatar,
        memberIds: mode === "group" ? members.map((m) => m.id) : [],
      });
      toast(mode === "group" ? "Grup dibuat" : "Saluran dibuat");
      close();
      router.push(`/chat/${id}`);
    } catch (e: any) {
      toast(e?.message ?? "Gagal menyimpan");
    }
    setBusy(false);
  };

  return (
    <Sheet open={open} onClose={close} title={mode ? TITLE[mode] : ""}>
      {mode === "contact" && (
        <div className="space-y-4">
          <div>
            <label className="text-sm font-medium mb-1.5 block">Username</label>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="@username"
              className={inputCls}
              onKeyDown={(e) => e.key === "Enter" && submit()}
            />
            <p className="text-xs text-muted-foreground mt-2">Minta username teman di halaman Profil mereka.</p>
          </div>
          <button
            onClick={submit}
            disabled={busy || !username.trim()}
            className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-semibold disabled:opacity-50 transition"
          >
            {busy ? "Mencari…" : "Mulai chat"}
          </button>
        </div>
      )}

      {mode && mode !== "contact" && (
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <label className="relative w-20 h-20 shrink-0 rounded-full bg-muted border border-border overflow-hidden cursor-pointer flex items-center justify-center">
              {preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview} alt="" className="w-full h-full object-cover" />
              ) : (
                <Camera size={24} className="text-muted-foreground" />
              )}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => pickAvatar(e.target.files?.[0])} />
            </label>
            <div className="flex-1 space-y-2">
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder={mode === "group" ? "Nama grup" : "Nama saluran"} className={inputCls} maxLength={60} />
            </div>
          </div>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Deskripsi (opsional)"
            rows={3}
            maxLength={300}
            className={inputCls + " resize-none"}
          />

          {mode === "group" && (
            <div className="space-y-3">
              <p className="text-sm font-medium">Anggota</p>
              <div className="flex gap-2">
                <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="@username" className={inputCls} onKeyDown={(e) => e.key === "Enter" && addMember()} />
                <button onClick={addMember} className="px-4 rounded-xl bg-muted font-medium hover:bg-muted/70 transition">Tambah</button>
              </div>
              <div className="space-y-1">
                {members.map((m) => (
                  <div key={m.id} className="wa-msg flex items-center gap-3 px-2 py-2 rounded-xl">
                    <div className="w-9 h-9 rounded-full bg-muted flex items-center justify-center text-sm font-semibold overflow-hidden">
                      {m.avatar_url ? <img src={m.avatar_url} alt="" className="w-full h-full object-cover" /> : initialOf(displayName(m))}
                    </div>
                    <span className="flex-1 truncate">{displayName(m)}</span>
                    <button onClick={() => setMembers((prev) => prev.filter((x) => x.id !== m.id))} className="p-1.5 rounded-full text-danger hover:bg-muted">
                      <UserMinus size={16} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <button
            onClick={submit}
            disabled={busy || !name.trim()}
            className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-semibold disabled:opacity-50 transition"
          >
            {busy ? "Menyimpan…" : mode === "group" ? "Buat grup" : "Buat saluran"}
          </button>
        </div>
      )}
    </Sheet>
  );
}

