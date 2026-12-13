"use client";

import { MessageCircle, Circle, Phone, User } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

interface BottomDockProps {
  avatarUrl?: string | null;
}

export default function BottomDock({ avatarUrl }: BottomDockProps) {
  const pathname = usePathname();

  const items = [
    { href: "/chat", icon: MessageCircle, label: "Chat" },
    { href: "/status", icon: Circle, label: "Status" },
    { href: "/calls", icon: Phone, label: "Panggilan" },
    { href: "/profile", icon: User, label: "Profil", isProfile: true },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-card/95 backdrop-blur-lg border-t border-border pb-safe">
      <div className="flex items-center justify-around h-16 max-w-lg mx-auto px-2">
        {items.map((item) => {
          const isActive = pathname.startsWith(item.href);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center flex-1 h-full transition-all duration-200 rounded-xl",
                isActive
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {item.isProfile ? (
                <div
                  className={cn(
                    "w-7 h-7 rounded-full overflow-hidden border-2 transition-all",
                    isActive ? "border-primary scale-110" : "border-transparent"
                  )}
                >
                  {avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={avatarUrl}
                      alt="Profil"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-muted flex items-center justify-center">
                      <User size={16} />
                    </div>
                  )}
                </div>
              ) : (
                <Icon
                  size={24}
                  strokeWidth={isActive ? 2.5 : 2}
                  className={cn(isActive && "scale-110")}
                />
              )}
              <span
                className={cn(
                  "text-[11px] mt-1 font-medium transition-all",
                  isActive && "font-semibold"
                )}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
