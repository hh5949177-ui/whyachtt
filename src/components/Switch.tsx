"use client";

import { cn } from "@/lib/utils";

export default function Switch({ on, onChange, disabled }: { on: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={cn("relative w-12 h-7 rounded-full transition-colors duration-300 shrink-0 disabled:opacity-50", on ? "bg-primary" : "bg-muted-foreground/30")}
    >
      <span
        className={cn(
          "absolute top-0.5 left-0.5 w-6 h-6 rounded-full bg-white shadow transition-transform duration-300 ease-out",
          on && "translate-x-5"
        )}
      />
    </button>
  );
}
