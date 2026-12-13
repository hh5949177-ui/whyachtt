"use client";

import { useState } from "react";
import { Reply, Forward, Copy, Volume2, Star, Flag, Trash2, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

export const QUICK_EMOJIS = ["👍", "❤️", "😂", "😮", "😢", "🙏"];
export const MORE_EMOJIS = [
  "🔥", "👏", "🎉", "💯", "😍", "🤔", "👀", "🙌",
  "😊", "😭", "😡", "🥳", "😎", "🤩", "😴", "🤝",
  "💔", "✨", "💪", "🙈", "🍕", "☕", "🌈", "⚡",
];

export type MsgAction = "reply" | "forward" | "copy" | "speak" | "star" | "report" | "delete";

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(v, max));
}

export default function ContextMenu({
  msg,
  rect,
  mine,
  starred,
  onClose,
  onReact,
  onAction,
}: {
  msg: any;
  rect: DOMRect;
  mine: boolean;
  starred: boolean;
  onClose: () => void;
  onReact: (emoji: string) => void;
  onAction: (action: MsgAction) => void;
}) {
  const [showMore, setShowMore] = useState(false);
  const vw = typeof window !== "undefined" ? window.innerWidth : 390;
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const isText = msg.type === "text" && !msg.deleted_for_everyone;

  const barW = 300;
  const menuW = 232;
  const pos = (w: number) =>
    mine
      ? { right: clamp(vw - rect.right, 8, vw - w - 8) }
      : { left: clamp(rect.left, 8, vw - w - 8) };

  const barTop = clamp(rect.top - (showMore ? 230 : 58), 8, vh - 60);
  const actionsTop = clamp(rect.bottom + 8, 8, vh - 340);

  const actions: { key: MsgAction; label: string; icon: any; show: boolean; danger?: boolean }[] = [
    { key: "reply", label: "Balas", icon: Reply, show: !msg.deleted_for_everyone },
    { key: "forward", label: "Teruskan", icon: Forward, show: !msg.deleted_for_everyone },
    { key: "copy", label: "Salin", icon: Copy, show: isText },
    { key: "speak", label: "Ucapkan", icon: Volume2, show: isText },
    { key: "star", label: starred ? "Hapus bintang" : "Beri bintang", icon: Star, show: !msg.deleted_for_everyone },
    { key: "report", label: "Laporkan", icon: Flag, show: !mine && !msg.deleted_for_everyone },
    { key: "delete", label: "Hapus", icon: Trash2, show: true, danger: true },
  ];

  return (
    <div className="fixed inset-0 z-[58] bg-black/50 wa-fade" onClick={onClose}>
      <div
        className="absolute wa-pop origin-top"
        style={{ top: barTop, width: barW, ...pos(barW) }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-card border border-border rounded-full shadow-2xl px-2 py-1.5 flex items-center justify-between">
          {QUICK_EMOJIS.map((e, i) => (
            <button
              key={e}
              onClick={() => onReact(e)}
              className="wa-tile w-10 h-10 rounded-full text-2xl hover:scale-125 active:scale-110 transition-transform flex items-center justify-center"
              style={{ animationDelay: `${i * 35}ms` }}
            >
              {e}
            </button>
          ))}
          <button
            onClick={() => setShowMore((v) => !v)}
            className="w-10 h-10 rounded-full bg-muted flex items-center justify-center"
            aria-label="Emoji lainnya"
          >
            <Plus size={18} className={cn("transition-transform duration-300", showMore && "rotate-45")} />
          </button>
        </div>
        {showMore && (
          <div className="mt-2 bg-card border border-border rounded-2xl shadow-2xl p-2 grid grid-cols-8 gap-1 wa-pop">
            {MORE_EMOJIS.map((e) => (
              <button key={e} onClick={() => onReact(e)} className="h-9 rounded-lg text-xl hover:bg-muted transition">
                {e}
              </button>
            ))}
          </div>
        )}
      </div>

      <div
        className="absolute w-[232px] bg-card border border-border rounded-2xl shadow-2xl py-1.5 wa-pop origin-top"
        style={{ top: actionsTop, ...pos(menuW) }}
        onClick={(e) => e.stopPropagation()}
      >
        {actions
          .filter((a) => a.show)
          .map((a, i) => {
            const Icon = a.icon;
            return (
              <button
                key={a.key}
                onClick={() => onAction(a.key)}
                className={cn(
                  "wa-tile w-full flex items-center justify-between px-4 py-3 text-sm text-left hover:bg-muted transition",
                  a.danger && "text-danger"
                )}
                style={{ animationDelay: `${i * 30}ms` }}
              >
                <span>{a.label}</span>
                <Icon size={18} className="opacity-70" />
              </button>
            );
          })}
      </div>
    </div>
  );
}
