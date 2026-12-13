"use client";

import { useEffect, useState } from "react";
import { Sheet } from "@/components/Sheet";
import { toast } from "@/components/Toaster";
import { initialOf, loadChatRows, sendMessage, type ChatRow } from "@/lib/chat";

export default function ForwardSheet({
  open,
  msg,
  onClose,
}: {
  open: boolean;
  msg: any | null;
  onClose: () => void;
}) {
  const [rows, setRows] = useState<ChatRow[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (open) loadChatRows().then(setRows);
  }, [open]);

  const forward = async (row: ChatRow) => {
    if (!msg) return;
    setBusy(row.id);
    try {
      await sendMessage(row.id, {
        type: msg.type,
        content: msg.content,
        file_url: msg.file_url,
        file_name: msg.file_name,
        file_size: msg.file_size,
        duration: msg.duration,
        forwarded: true,
      });
      toast(`Diteruskan ke ${row.title}`);
      onClose();
    } catch (e: any) {
      toast(e?.message ?? "Gagal meneruskan");
    }
    setBusy(null);
  };

  return (
    <Sheet open={open} onClose={onClose} title="Teruskan ke">
      {rows.length === 0 && <p className="text-sm text-muted-foreground py-6 text-center">Belum ada chat tujuan.</p>}
      <div className="space-y-1">
        {rows.map((r, i) => (
          <button
            key={r.id}
            onClick={() => forward(r)}
            disabled={busy !== null}
            className="wa-tile w-full flex items-center gap-3 px-2 py-2.5 rounded-xl hover:bg-muted transition text-left disabled:opacity-60"
            style={{ animationDelay: `${i * 30}ms` }}
          >
            <div className="w-11 h-11 rounded-full bg-muted overflow-hidden flex items-center justify-center font-semibold">
              {r.avatar ? <img src={r.avatar} alt="" className="w-full h-full object-cover" /> : initialOf(r.title)}
            </div>
            <span className="flex-1 truncate font-medium">{r.title}</span>
            {busy === r.id && <span className="text-xs text-muted-foreground">Mengirim…</span>}
          </button>
        ))}
      </div>
    </Sheet>
  );
}
