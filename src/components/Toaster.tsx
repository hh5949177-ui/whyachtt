"use client";

import { useEffect, useState } from "react";

export function toast(message: string) {
  window.dispatchEvent(new CustomEvent("wa-toast", { detail: message }));
}

export default function Toaster() {
  const [items, setItems] = useState<{ id: number; text: string }[]>([]);

  useEffect(() => {
    let counter = 0;
    const handler = (e: Event) => {
      const text = (e as CustomEvent<string>).detail;
      const id = ++counter;
      setItems((prev) => [...prev, { id, text }]);
      window.setTimeout(() => setItems((prev) => prev.filter((i) => i.id !== id)), 2400);
    };
    window.addEventListener("wa-toast", handler);
    return () => window.removeEventListener("wa-toast", handler);
  }, []);

  return (
    <div className="fixed top-4 inset-x-0 z-[80] flex flex-col items-center gap-2 pointer-events-none">
      {items.map((i) => (
        <div key={i.id} className="wa-toast px-4 py-2 rounded-full bg-card border border-border shadow-lg text-sm">
          {i.text}
        </div>
      ))}
    </div>
  );
}
