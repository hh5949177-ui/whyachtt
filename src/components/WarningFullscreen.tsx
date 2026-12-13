"use client";

import { AlertTriangle, X } from "lucide-react";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

interface Warning {
  id: string;
  reason: string;
  created_at: string;
}

export default function WarningFullscreen() {
  const [warning, setWarning] = useState<Warning | null>(null);
  const supabase = createClient();

  useEffect(() => {
    // Cek warning terbaru yang belum dilihat
    const checkWarning = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data } = await supabase
        .from("warnings")
        .select("id, reason, created_at")
        .eq("user_id", user.id)
        .eq("is_fullscreen", true)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (data) {
        setWarning(data);
      }
    };

    checkWarning();

    // Realtime listener (opsional)
    const channel = supabase
      .channel("warnings")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "warnings" },
        (payload) => {
          // bisa di-filter per user
          setWarning(payload.new as Warning);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  if (!warning) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-6">
      <div className="bg-card border-2 border-warning rounded-3xl max-w-md w-full p-6 shadow-2xl animate-in zoom-in-95">
        <div className="flex flex-col items-center text-center">
          <div className="w-16 h-16 rounded-full bg-warning/20 flex items-center justify-center mb-4">
            <AlertTriangle size={32} className="text-warning" />
          </div>

          <h2 className="text-xl font-bold mb-2">Peringatan Resmi</h2>
          <p className="text-muted-foreground text-sm mb-4">
            Kamu menerima peringatan dari tim whyachat
          </p>

          <div className="w-full bg-muted/50 rounded-xl p-4 mb-6 text-left">
            <p className="text-sm leading-relaxed">{warning.reason}</p>
          </div>

          <p className="text-xs text-muted-foreground mb-4">
            Peringatan berulang dapat menyebabkan penangguhan akun.
          </p>

          <button
            onClick={() => setWarning(null)}
            className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:opacity-90 transition"
          >
            Saya Mengerti
          </button>
        </div>
      </div>
    </div>
  );
}
