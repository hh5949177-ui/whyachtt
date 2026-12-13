"use client";

import { useEffect, useRef, useState } from "react";
import { Plus, Mic, Send, Trash2, FileText, Video, Image as ImageIcon, Smile, Reply, X } from "lucide-react";
import { Sheet } from "@/components/Sheet";
import { toast } from "@/components/Toaster";
import { cn } from "@/lib/utils";
import { fmtDuration, sendMessage, uploadFile } from "@/lib/chat";

type Kind = "document" | "video" | "image" | "sticker";

const TILES: { kind: Kind; label: string; icon: any; accept: string; color: string }[] = [
  { kind: "document", label: "Dokumen", icon: FileText, accept: "*/*", color: "bg-blue-500/20 text-blue-400" },
  { kind: "video", label: "Video", icon: Video, accept: "video/*", color: "bg-pink-500/20 text-pink-400" },
  { kind: "image", label: "Foto", icon: ImageIcon, accept: "image/*", color: "bg-violet-500/20 text-violet-400" },
  { kind: "sticker", label: "Stiker", icon: Smile, accept: "image/*", color: "bg-amber-500/20 text-amber-400" },
];

export default function Composer({
  convId,
  replyTo,
  replyPreview,
  onCancelReply,
  onSent,
}: {
  convId: string;
  replyTo: any | null;
  replyPreview: string | null;
  onCancelReply: () => void;
  onSent: (row: any) => void;
}) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [attachOpen, setAttachOpen] = useState(false);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);

  const taRef = useRef<HTMLTextAreaElement>(null);
  const fileRefs = useRef<Record<Kind, HTMLInputElement | null>>({ document: null, video: null, image: null, sticker: null });
  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const cancelRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const secRef = useRef(0);

  const hasText = text.trim().length > 0;

  // Kotak teks tumbuh ke atas (sampai batas tinggi tertentu)
  useEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = `${Math.min(ta.scrollHeight, 160)}px`;
  }, [text]);

  const sendText = async () => {
    const t = text.trim();
    if (!t || sending) return;
    setSending(true);
    try {
      const row = await sendMessage(convId, { type: "text", content: t, reply_to: replyTo?.id ?? null });
      onSent(row);
      setText("");
      onCancelReply();
    } catch (e: any) {
      toast(e?.message ?? "Gagal mengirim pesan");
    }
    setSending(false);
  };

  const sendFile = async (file: File, kind: Kind) => {
    if (file.size > 100 * 1024 * 1024) return toast("Ukuran file maksimal 100MB");
    setSending(true);
    try {
      const path = await uploadFile("chat-files", convId, file, file.name);
      const row = await sendMessage(convId, {
        type: kind === "document" ? "document" : kind === "sticker" ? "sticker" : kind === "video" ? "video" : "image",
        file_url: path,
        file_name: file.name,
        file_size: file.size,
        reply_to: replyTo?.id ?? null,
      });
      onSent(row);
      onCancelReply();
    } catch (e: any) {
      toast(e?.message ?? "Gagal mengirim file");
    }
    setSending(false);
  };

  const stopRecording = (cancel: boolean) => {
    cancelRef.current = cancel;
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
    recRef.current?.stop();
    setRecording(false);
  };

  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      return toast("Perekam suara tidak didukung di browser ini");
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"].find((m) => MediaRecorder.isTypeSupported(m)) || "";
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      chunksRef.current = [];
      cancelRef.current = false;
      rec.ondataavailable = (e) => {
        if (e.data.size) chunksRef.current.push(e.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (cancelRef.current) return;
        const type = rec.mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type });
        const ext = type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm";
        setSending(true);
        try {
          const name = `voice-${Date.now()}.${ext}`;
          const path = await uploadFile("chat-files", convId, blob, name);
          const row = await sendMessage(convId, {
            type: "audio",
            file_url: path,
            file_name: name,
            file_size: blob.size,
            duration: secRef.current,
            reply_to: replyTo?.id ?? null,
          });
          onSent(row);
          onCancelReply();
        } catch (e: any) {
          toast(e?.message ?? "Gagal mengirim pesan suara");
        }
        setSending(false);
      };
      recRef.current = rec;
      rec.start();
      secRef.current = 0;
      setSeconds(0);
      setRecording(true);
      timerRef.current = window.setInterval(() => {
        secRef.current += 1;
        setSeconds(secRef.current);
      }, 1000);
    } catch {
      toast("Izin mikrofon ditolak");
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Di desktop, Enter kirim; di HP, Enter baris baru
    if (e.key === "Enter" && !e.shiftKey && window.matchMedia("(pointer: fine)").matches) {
      e.preventDefault();
      sendText();
    }
  };

  return (
    <div className="border-t border-border bg-card/95 backdrop-blur px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      {replyTo && (
        <div className="flex items-center gap-2 mb-2 px-3 py-2 rounded-xl bg-muted wa-msg">
          <Reply size={16} className="text-primary shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-xs text-primary font-medium">Membalas</p>
            <p className="text-sm truncate">{replyPreview}</p>
          </div>
          <button onClick={onCancelReply} className="p-1 rounded-full hover:bg-card" aria-label="Batalkan balasan">
            <X size={16} />
          </button>
        </div>
      )}

      {recording ? (
        <div className="flex items-center gap-3 wa-msg">
          <button onClick={() => stopRecording(true)} className="p-3 rounded-full text-danger hover:bg-muted transition" aria-label="Batalkan rekaman">
            <Trash2 size={22} />
          </button>
          <div className="flex-1 flex items-center gap-2.5 px-4 py-2.5 rounded-full bg-muted">
            <span className="w-2.5 h-2.5 rounded-full bg-danger wa-rec" />
            <span className="font-mono text-sm">{fmtDuration(seconds)}</span>
            <span className="text-xs text-muted-foreground">Merekam…</span>
          </div>
          <button onClick={() => stopRecording(false)} className="h-11 w-11 shrink-0 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-lg transition active:scale-95" aria-label="Kirim pesan suara">
            <Send size={18} />
          </button>
        </div>
      ) : (
        <div className="flex items-end gap-2">
          <button
            onClick={() => setAttachOpen(true)}
            className="h-11 w-11 shrink-0 rounded-full hover:bg-muted flex items-center justify-center transition"
            aria-label="Lampirkan"
          >
            <Plus size={24} className={cn("transition-transform duration-300", attachOpen && "rotate-45")} />
          </button>

          <div className="flex-1 min-w-0 rounded-3xl bg-muted px-4 py-2.5">
            <textarea
              ref={taRef}
              rows={1}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Ketik pesan"
              className="w-full bg-transparent outline-none resize-none text-[15px] leading-5 overflow-y-auto"
            />
          </div>

          <div className="relative h-11 w-11 shrink-0">
            <button
              onClick={startRecording}
              aria-label="Pesan suara"
              className={cn(
                "wa-swap absolute inset-0 rounded-full bg-primary text-primary-foreground flex items-center justify-center",
                hasText ? "wa-swap-hide" : "wa-swap-show"
              )}
            >
              <Mic size={20} />
            </button>
            <button
              onClick={sendText}
              disabled={sending}
              aria-label="Kirim"
              className={cn(
                "wa-swap absolute inset-0 rounded-full bg-primary text-primary-foreground flex items-center justify-center",
                hasText ? "wa-swap-show" : "wa-swap-hide"
              )}
            >
              <Send size={18} />
            </button>
          </div>
        </div>
      )}

      <Sheet open={attachOpen} onClose={() => setAttachOpen(false)} title="Lampirkan">
        <div className="grid grid-cols-4 gap-3">
          {TILES.map((t, i) => {
            const Icon = t.icon;
            return (
              <button
                key={t.kind}
                onClick={() => {
                  setAttachOpen(false);
                  window.setTimeout(() => fileRefs.current[t.kind]?.click(), 250);
                }}
                className="wa-tile flex flex-col items-center gap-2 py-4 rounded-2xl hover:bg-muted transition active:scale-95"
                style={{ animationDelay: `${i * 70}ms` }}
              >
                <span className={cn("w-14 h-14 rounded-full flex items-center justify-center", t.color)}>
                  <Icon size={26} />
                </span>
                <span className="text-xs font-medium">{t.label}</span>
              </button>
            );
          })}
        </div>
      </Sheet>

      {TILES.map((t) => (
        <input
          key={t.kind}
          ref={(el) => {
            fileRefs.current[t.kind] = el;
          }}
          type="file"
          accept={t.accept}
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) sendFile(f, t.kind);
            e.target.value = "";
          }}
        />
      ))}
    </div>
  );
}
