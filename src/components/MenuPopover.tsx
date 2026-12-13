"use client";

import { useEffect } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface MenuItem {
  label: string;
  icon?: LucideIcon;
  onSelect: () => void;
  danger?: boolean;
}

export default function MenuPopover({
  open,
  onClose,
  items,
}: {
  open: boolean;
  onClose: () => void;
  items: MenuItem[];
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[55] wa-fade" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="absolute top-14 right-3 min-w-[220px] rounded-2xl bg-card border border-border shadow-2xl py-1.5 wa-pop origin-top-right"
      >
        {items.map((it, i) => {
          const Icon = it.icon;
          return (
            <button
              key={i}
              onClick={() => {
                onClose();
                it.onSelect();
              }}
              className={cn(
                "w-full flex items-center justify-between gap-6 px-4 py-3 text-sm text-left hover:bg-muted transition",
                it.danger && "text-danger"
              )}
            >
              <span>{it.label}</span>
              {Icon && <Icon size={18} className="opacity-70" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
