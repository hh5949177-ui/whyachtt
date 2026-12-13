export interface Theme {
  id: string;
  name: string;
  color: string;
  category: "dark" | "light" | "glass" | "material" | "neon" | "nature" | "special" | "noir" | "ios";
}

export const THEMES: Theme[] = [
  // whyachat & iOS
  { id: "whyachat", name: "whyachat Noir", color: "#ffffff", category: "noir" },
  { id: "ios-dark", name: "iOS Dark", color: "#0a84ff", category: "ios" },
  { id: "ios-light", name: "iOS Light", color: "#007aff", category: "ios" },

  // Classic
  { id: "whatsapp-dark", name: "WhatsApp Dark", color: "#00a884", category: "dark" },
  { id: "whatsapp-light", name: "WhatsApp Light", color: "#00a884", category: "light" },
  { id: "oled-black", name: "OLED Pure Black", color: "#25d366", category: "dark" },

  // Glass & Material
  { id: "liquid-glass", name: "Liquid Glass", color: "#a78bfa", category: "glass" },
  { id: "material-you", name: "Material You", color: "#d0bcff", category: "material" },
  { id: "frosted", name: "Frosted Glass", color: "#94a3b8", category: "glass" },

  // Neon & Cyber
  { id: "neon-cyber", name: "Neon Cyber", color: "#00f5ff", category: "neon" },
  { id: "neon-pink", name: "Neon Pink", color: "#ff00aa", category: "neon" },
  { id: "cyberpunk", name: "Cyberpunk 2077", color: "#fcee0a", category: "neon" },
  { id: "matrix", name: "Matrix", color: "#00ff41", category: "neon" },

  // Colors
  { id: "midnight-purple", name: "Midnight Purple", color: "#8b5cf6", category: "dark" },
  { id: "ocean-blue", name: "Ocean Blue", color: "#3b82f6", category: "dark" },
  { id: "deep-ocean", name: "Deep Ocean", color: "#1e3a5f", category: "dark" },
  { id: "forest-green", name: "Forest Green", color: "#22c55e", category: "nature" },
  { id: "emerald", name: "Emerald", color: "#10b981", category: "nature" },
  { id: "sunset-orange", name: "Sunset Orange", color: "#f97316", category: "nature" },
  { id: "rose-gold", name: "Rose Gold", color: "#f43f5e", category: "special" },
  { id: "sakura", name: "Sakura", color: "#f9a8d4", category: "nature" },
  { id: "mocha", name: "Mocha", color: "#a18072", category: "special" },
  { id: "amber", name: "Amber", color: "#f59e0b", category: "special" },
  { id: "crimson", name: "Crimson", color: "#ef4444", category: "dark" },
  { id: "indigo", name: "Indigo", color: "#6366f1", category: "dark" },
  { id: "violet", name: "Violet", color: "#7c3aed", category: "dark" },
  { id: "fuchsia", name: "Fuchsia", color: "#d946ef", category: "dark" },
  { id: "cyan", name: "Cyan", color: "#06b6d4", category: "dark" },
  { id: "teal", name: "Teal", color: "#14b8a6", category: "nature" },
  { id: "lime", name: "Lime", color: "#84cc16", category: "nature" },
  { id: "sky", name: "Sky", color: "#0ea5e9", category: "light" },
  { id: "pink", name: "Pink", color: "#ec4899", category: "special" },
  { id: "golden", name: "Golden", color: "#eab308", category: "special" },
  { id: "slate", name: "Slate", color: "#64748b", category: "dark" },
  { id: "blue-gray", name: "Blue Gray", color: "#475569", category: "dark" },

  // Developer themes
  { id: "nord", name: "Nord", color: "#88c0d0", category: "special" },
  { id: "dracula", name: "Dracula", color: "#bd93f9", category: "special" },
  { id: "monokai", name: "Monokai", color: "#f92672", category: "special" },
  { id: "solarized", name: "Solarized Dark", color: "#268bd2", category: "special" },
  { id: "gruvbox", name: "Gruvbox", color: "#fabd2f", category: "special" },
  { id: "catppuccin", name: "Catppuccin Mocha", color: "#cba6f7", category: "special" },
  { id: "tokyo-night", name: "Tokyo Night", color: "#7aa2f7", category: "special" },
  { id: "one-dark", name: "One Dark Pro", color: "#61afef", category: "special" },
];

export const ROLES = [
  { name: "user", display_name: "Pengguna", color: "#94a3b8", priority: 0 },
  { name: "verified", display_name: "Terverifikasi", color: "#3b82f6", priority: 10 },
  { name: "premium", display_name: "Premium", color: "#f59e0b", priority: 20 },
  { name: "moderator", display_name: "Moderator", color: "#8b5cf6", priority: 30 },
  { name: "admin", display_name: "Admin", color: "#ef4444", priority: 50 },
  { name: "superadmin", display_name: "Super Admin", color: "#dc2626", priority: 100 },
  { name: "developer", display_name: "Developer", color: "#06b6d4", priority: 90 },
  { name: "official", display_name: "Official", color: "#10b981", priority: 40 },
  { name: "vip", display_name: "VIP", color: "#ec4899", priority: 25 },
  { name: "streamer", display_name: "Streamer", color: "#a855f7", priority: 15 },
  { name: "partner", display_name: "Partner", color: "#14b8a6", priority: 35 },
  { name: "support", display_name: "Support", color: "#6366f1", priority: 45 },
  { name: "banned", display_name: "Banned", color: "#000000", priority: -10 },
  { name: "suspended", display_name: "Ditangguhkan", color: "#f97316", priority: -5 },
  { name: "beta", display_name: "Beta Tester", color: "#84cc16", priority: 5 },
  { name: "contributor", display_name: "Kontributor", color: "#22c55e", priority: 12 },
  { name: "influencer", display_name: "Influencer", color: "#e11d48", priority: 18 },
  { name: "staff", display_name: "Staff", color: "#7c3aed", priority: 55 },
  { name: "owner", display_name: "Owner", color: "#b91c1c", priority: 200 },
  { name: "bot", display_name: "Bot", color: "#64748b", priority: 1 },
  { name: "early", display_name: "Early Supporter", color: "#fbbf24", priority: 8 },
  { name: "legend", display_name: "Legend", color: "#f43f5e", priority: 70 },
];
