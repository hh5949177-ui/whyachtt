"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}) {
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (open) {
      setMounted(true);
      const raf = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(raf);
    }
    setVisible(false);
    const t = window.setTimeout(() => setMounted(false), 260);
    return () => window.clearTimeout(t);
  }, [open]);

  if (!mounted) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center">
      <div
        className={cn(
          "absolute inset-0 bg-black/60 transition-opacity duration-200",
          visible ? "opacity-100" : "opacity-0"
        )}
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        className={cn(
          "relative w-full max-w-lg bg-card border-t border-border rounded-t-3xl max-h-[88dvh] overflow-y-auto transition-transform duration-300 ease-out",
          visible ? "translate-y-0" : "translate-y-full"
        )}
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
      >
        <div className="sticky top-0 z-10 bg-card/95 backdrop-blur px-4 pt-3 pb-2">
          <div className="mx-auto w-10 h-1 rounded-full bg-muted-foreground/40" />
          <div className="flex items-center justify-between mt-2">
            <h2 className="font-semibold text-lg">{title ?? ""}</h2>
            <button onClick={onClose} className="p-2 -mr-2 rounded-full hover:bg-muted transition" aria-label="Tutup">
              <X size={20} />
            </button>
          </div>
        </div>
        <div className="px-4 pb-6">{children}</div>
      </div>
    </div>
  );
}

export interface ActionItem {
  label: string;
  icon?: LucideIcon;
  onSelect: () => void;
  danger?: boolean;
}

export function ActionSheet({
  open,
  onClose,
  title,
  actions,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  actions: ActionItem[];
}) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <div className="space-y-1">
        {actions.map((a, i) => {
          const Icon = a.icon;
          return (
            <button
              key={i}
              onClick={() => {
                onClose();
                a.onSelect();
              }}
              className={cn(
                "w-full flex items-center gap-4 px-3 py-3.5 rounded-xl hover:bg-muted transition text-left",
                a.danger ? "text-danger" : ""
              )}
            >
              {Icon && <Icon size={20} className={a.danger ? "" : "text-primary"} />}
              <span className="font-medium">{a.label}</span>
            </button>
          );
        })}
        <button
          onClick={onClose}
          className="w-full mt-2 py-3.5 rounded-xl bg-muted hover:bg-muted/70 font-semibold transition"
        >
          Batal
        </button>
      </div>
    </Sheet>
  );
}
