"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { FileText, Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { fmtSize, fmtTime, signedUrl } from "@/lib/chat";

export interface Reaction {
  emoji: string;
  count: number;
  mine: boolean;
}

export default function MessageBubble({
  msg,
  mine,
  showName,
  senderName,
  quoted,
  reactions,
  starred,
  selected,
  onOpen,
}: {
  msg: any;
  mine: boolean;
  showName: boolean;
  senderName: string;
  quoted: string | null;
  reactions: Reaction[];
  starred: boolean;
  selected: boolean;
  onOpen: (rect: DOMRect, msg: any) => void;
}) {
  const bubbleRef = useRef<HTMLDivElement>(null);
  const timer = useRef<number | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const deleted = !!msg.deleted_for_everyone;

  useEffect(() => {
    if (!msg.file_url || deleted) return;
    let alive = true;
    signedUrl("chat-files", msg.file_url).then((u) => alive && setUrl(u));
    return () => {
      alive = false;
    };
  }, [msg.file_url, deleted]);

  const cancel = () => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
    start.current = null;
  };

  const onDown = (e: ReactPointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    start.current = { x: e.clientX, y: e.clientY };
    timer.current = window.setTimeout(() => {
      if (bubbleRef.current) {
        navigator.vibrate?.(25);
        onOpen(bubbleRef.current.getBoundingClientRect(), msg);
      }
      timer.current = null;
    }, 380);
  };

  const onMove = (e: ReactPointerEvent) => {
    if (start.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 10) cancel();
  };

  const isSticker = msg.type === "sticker" && !deleted;

  const body = () => {
    if (deleted) return <p className="italic opacity-70 text-sm">🚫 Pesan ini telah dihapus</p>;
    switch (msg.type) {
      case "image":
        return url ? <img src={url} alt={msg.file_name ?? ""} className="rounded-xl max-w-[260px] max-h-[360px] object-cover" /> : <div className="w-48 h-36 rounded-xl bg-black/10 animate-pulse" />;
      case "sticker":
        return url ? <img src={url} alt="stiker" className="w-32 h-32 object-contain" /> : <div className="w-32 h-32 rounded-xl bg-black/10 animate-pulse" />;
      case "video":
        return url ? <video controls preload="metadata" src={url} className="rounded-xl max-w-[260px] max-h-[360px]" /> : <div className="w-56 h-36 rounded-xl bg-black/10 animate-pulse" />;
      case "audio":
        return (
          <div className="flex items-center gap-2 min-w-[220px]">
            {url ? <audio controls preload="metadata" src={url} className="h-9 max-w-[230px]" /> : <div className="h-9 w-full rounded-full bg-black/10 animate-pulse" />}
          </div>
        );
      case "document":
        return (
          <a href={url ?? "#"} target="_blank" rel="noopener noreferrer" download={msg.file_name ?? undefined} className="flex items-center gap-3 p-2.5 rounded-xl bg-black/10 min-w-[200px]">
            <FileText size={28} className="shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-medium truncate max-w-[180px]">{msg.file_name ?? "Dokumen"}</p>
              <p className="text-xs opacity-70">{fmtSize(msg.file_size)}</p>
            </div>
          </a>
        );
      default:
        return <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">{msg.content}</p>;
    }
  };

  return (
    <div className={cn("flex w-full wa-msg", mine ? "justify-end" : "justify-start")}>
      <div className={cn("max-w-[82%] flex flex-col", mine ? "items-end" : "items-start")}>
        {showName && !mine && <span className="text-xs font-semibold text-primary ml-2 mb-0.5">{senderName}</span>}
        <div
          ref={bubbleRef}
          onPointerDown={onDown}
          onPointerUp={cancel}
          onPointerLeave={cancel}
          onPointerCancel={cancel}
          onPointerMove={onMove}
          onContextMenu={(e) => {
            e.preventDefault();
            cancel();
            if (bubbleRef.current) onOpen(bubbleRef.current.getBoundingClientRect(), msg);
          }}
          style={{ WebkitTouchCallout: "none" }}
          className={cn(
            "relative select-none rounded-2xl px-3 py-2 shadow-sm transition-shadow",
            isSticker ? "bg-transparent border-0 shadow-none px-0 py-0" : mine ? "bg-primary text-primary-foreground rounded-br-md" : "bg-card border border-border rounded-bl-md",
            selected && "ring-2 ring-primary/70"
          )}
        >
          {quoted && !deleted && (
            <div className="mb-1.5 rounded-lg px-2.5 py-1.5 bg-black/15 border-l-2 border-current text-xs truncate max-w-[240px]">{quoted}</div>
          )}
          {msg.forwarded && !deleted && <p className="text-[11px] italic opacity-70 mb-0.5">↪ Diteruskan</p>}
          {body()}
          {msg.content && msg.type !== "text" && !deleted && msg.type !== "document" && (
            <p className="mt-1 text-sm whitespace-pre-wrap break-words">{msg.content}</p>
          )}
          <div className={cn("flex items-center justify-end gap-1 mt-0.5 text-[10px]", isSticker ? "text-muted-foreground" : "opacity-70")}>
            {starred && !deleted && <Star size={10} fill="currentColor" />}
            {msg.duration ? <span className="mr-1">{Math.floor(msg.duration / 60)}:{String(msg.duration % 60).padStart(2, "0")}</span> : null}
            <span>{fmtTime(msg.created_at)}</span>
          </div>
        </div>
        {reactions.length > 0 && (
          <div className="-mt-2 flex gap-1 px-1 wa-pop">
            {reactions.map((r) => (
              <span key={r.emoji} className={cn("px-1.5 py-0.5 rounded-full bg-card border text-xs shadow", r.mine ? "border-primary" : "border-border")}>
                {r.emoji}
                {r.count > 1 && <span className="ml-0.5 text-[10px]">{r.count}</span>}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
