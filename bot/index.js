/**
 * whyachat Telegram Admin Bot
 * 
 * Fitur:
 * - Cek semua akun
 * - Cari akun
 * - Lihat detail + menu aksi (role, verifikasi, warning, suspend, dll)
 * - Lihat banding (appeals)
 * - Notifikasi real-time (opsional)
 *
 * Setup:
 * 1. Buat bot di @BotFather → dapatkan BOT_TOKEN
 * 2. Isi .env di folder bot/
 * 3. npm install && npm start
 */

import { Telegraf, Markup } from "telegraf";
import { createClient } from "@supabase/supabase-js";
import "dotenv/config";

const bot = new Telegraf(process.env.BOT_TOKEN);
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY // pakai service role agar bisa akses semua data
);

// Hanya admin yang boleh pakai bot (isi Telegram user ID kamu)
const ADMIN_IDS = (process.env.ADMIN_TELEGRAM_IDS || "")
  .split(",")
  .map((id) => Number(id.trim()))
  .filter(Boolean);

function isAdmin(ctx) {
  return ADMIN_IDS.length === 0 || ADMIN_IDS.includes(ctx.from.id);
}

// ========== START ==========
bot.start(async (ctx) => {
  if (!isAdmin(ctx)) {
    return ctx.reply("⛔ Kamu tidak memiliki akses ke bot admin ini.");
  }

  await ctx.reply(
    `🛡 *whyachat Admin Bot*\n\nSelamat datang, ${ctx.from.first_name}!\n\nGunakan tombol di bawah untuk mengelola platform.`,
    {
      parse_mode: "Markdown",
      ...Markup.keyboard([
        ["📋 Cek Semua Akun", "🔍 Cari Akun"],
        ["⚖️ Lihat Banding", "📊 Statistik"],
        ["🔄 Refresh"],
      ]).resize(),
    }
  );
});

// ========== CEK SEMUA AKUN ==========
bot.hears("📋 Cek Semua Akun", async (ctx) => {
  if (!isAdmin(ctx)) return;

  const { data: users, error } = await supabase
    .from("profiles")
    .select("id, display_name, username, is_verified, is_suspended, warning_count, role_id, created_at")
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) {
    return ctx.reply("❌ Gagal mengambil data: " + error.message);
  }

  if (!users || users.length === 0) {
    return ctx.reply("Belum ada akun terdaftar.");
  }

  await ctx.reply(`📋 *20 Akun Terbaru*\n\nKetuk tombol untuk kelola:`, {
    parse_mode: "Markdown",
  });

  for (const user of users) {
    const status = user.is_suspended ? "🔴 Suspended" : "🟢 Aktif";
    const verified = user.is_verified ? "✅" : "";
    const label = `${verified} ${user.display_name || user.username || "Tanpa Nama"} • ${status} • ⚠${user.warning_count}`;

    await ctx.reply(label, {
      ...Markup.inlineKeyboard([
        Markup.button.callback("Kelola", `user:${user.id}`),
      ]),
    });
  }
});

// ========== CARI AKUN ==========
bot.hears("🔍 Cari Akun", async (ctx) => {
  if (!isAdmin(ctx)) return;
  await ctx.reply("Ketik username atau nama yang ingin dicari:\n\nContoh: `/cari ahmad`", {
    parse_mode: "Markdown",
  });
});

bot.command("cari", async (ctx) => {
  if (!isAdmin(ctx)) return;
  const query = ctx.message.text.split(" ").slice(1).join(" ").trim();
  if (!query) return ctx.reply("Contoh: `/cari ahmad`", { parse_mode: "Markdown" });

  const { data: users } = await supabase
    .from("profiles")
    .select("id, display_name, username, is_verified, is_suspended, warning_count")
    .or(`display_name.ilike.%${query}%,username.ilike.%${query}%`)
    .limit(10);

  if (!users || users.length === 0) {
    return ctx.reply("Tidak ditemukan.");
  }

  for (const user of users) {
    const status = user.is_suspended ? "🔴" : "🟢";
    await ctx.reply(
      `${status} ${user.display_name} (@${user.username})\nPeringatan: ${user.warning_count}`,
      {
        ...Markup.inlineKeyboard([
          Markup.button.callback("Kelola Akun", `user:${user.id}`),
        ]),
      }
    );
  }
});

// ========== DETAIL + MENU AKSI ==========
bot.action(/user:(.+)/, async (ctx) => {
  if (!isAdmin(ctx)) return;
  const userId = ctx.match[1];

  const { data: user } = await supabase
    .from("profiles")
    .select("*, roles(display_name, color)")
    .eq("id", userId)
    .single();

  if (!user) return ctx.answerCbQuery("Akun tidak ditemukan");

  const text = `
👤 *Detail Akun*

Nama: ${user.display_name || "-"}
Username: @${user.username || "-"}
Verified: ${user.is_verified ? "✅ Ya" : "❌ Tidak"}
Role: ${user.roles?.display_name || "User"}
Peringatan: ${user.warning_count}
Status: ${user.is_suspended ? "🔴 Ditangguhkan" : "🟢 Aktif"}
${user.suspension_reason ? `Alasan: ${user.suspension_reason}` : ""}
Dibuat: ${new Date(user.created_at).toLocaleDateString("id-ID")}
  `.trim();

  await ctx.editMessageText(text, {
    parse_mode: "Markdown",
    ...Markup.inlineKeyboard([
      [
        Markup.button.callback(
          user.is_verified ? "Cabut Verifikasi" : "Beri Verifikasi",
          `verify:${userId}`
        ),
      ],
      [
        Markup.button.callback("Ubah Role", `rolemenu:${userId}`),
        Markup.button.callback("Kirim Warning", `warn:${userId}`),
      ],
      [
        Markup.button.callback(
          user.is_suspended ? "Lepas Suspend" : "Suspend / Ban",
          `suspend:${userId}`
        ),
      ],
      [Markup.button.callback("« Kembali", "back_main")],
    ]),
  });
});

// ========== VERIFIKASI ==========
bot.action(/verify:(.+)/, async (ctx) => {
  if (!isAdmin(ctx)) return;
  const userId = ctx.match[1];

  const { data: user } = await supabase
    .from("profiles")
    .select("is_verified")
    .eq("id", userId)
    .single();

  const newVal = !user.is_verified;
  await supabase
    .from("profiles")
    .update({ is_verified: newVal, verification_type: newVal ? "blue" : null })
    .eq("id", userId);

  await ctx.answerCbQuery(newVal ? "✅ Verifikasi diberikan" : "Verifikasi dicabut");
  // Refresh detail
  ctx.match = [null, userId];
  return bot.handleUpdate({
    ...ctx.update,
    callback_query: { ...ctx.update.callback_query, data: `user:${userId}` },
  });
});

// ========== WARNING ==========
bot.action(/warn:(.+)/, async (ctx) => {
  if (!isAdmin(ctx)) return;
  const userId = ctx.match[1];

  await ctx.reply(
    `Ketik alasan peringatan untuk user ini:\n\nContoh: /warn ${userId} Melanggar aturan komunitas`
  );
});

bot.command("warn", async (ctx) => {
  if (!isAdmin(ctx)) return;
  const parts = ctx.message.text.split(" ");
  const userId = parts[1];
  const reason = parts.slice(2).join(" ");

  if (!userId || !reason) {
    return ctx.reply("Format: /warn <user_id> <alasan>");
  }

  // Insert warning
  await supabase.from("warnings").insert({
    user_id: userId,
    issued_by: null, // bisa diisi admin id
    reason,
    is_fullscreen: true,
  });

  // Naikkan counter
  const { data: profile } = await supabase
    .from("profiles")
    .select("warning_count")
    .eq("id", userId)
    .single();

  await supabase
    .from("profiles")
    .update({ warning_count: (profile?.warning_count || 0) + 1 })
    .eq("id", userId);

  await ctx.reply(`⚠️ Peringatan fullscreen berhasil dikirim.\nAlasan: ${reason}`);
});

// ========== SUSPEND ==========
bot.action(/suspend:(.+)/, async (ctx) => {
  if (!isAdmin(ctx)) return;
  const userId = ctx.match[1];

  const { data: user } = await supabase
    .from("profiles")
    .select("is_suspended")
    .eq("id", userId)
    .single();

  if (user.is_suspended) {
    await supabase
      .from("profiles")
      .update({
        is_suspended: false,
        suspended_until: null,
        suspension_reason: null,
      })
      .eq("id", userId);
    await ctx.answerCbQuery("🟢 Suspend dilepas");
  } else {
    await ctx.reply(
      `Ketik alasan suspend:\n\n/suspend ${userId} Melanggar aturan berat`
    );
  }
});

bot.command("suspend", async (ctx) => {
  if (!isAdmin(ctx)) return;
  const parts = ctx.message.text.split(" ");
  const userId = parts[1];
  const reason = parts.slice(2).join(" ") || "Pelanggaran aturan";

  await supabase
    .from("profiles")
    .update({
      is_suspended: true,
      suspension_reason: reason,
      suspended_until: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), // 7 hari
    })
    .eq("id", userId);

  await ctx.reply(`🔴 Akun berhasil ditangguhkan.\nAlasan: ${reason}`);
});

// ========== BANDING ==========
bot.hears("⚖️ Lihat Banding", async (ctx) => {
  if (!isAdmin(ctx)) return;

  const { data: appeals } = await supabase
    .from("appeals")
    .select("*, profiles(display_name, username)")
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(10);

  if (!appeals || appeals.length === 0) {
    return ctx.reply("Tidak ada banding pending.");
  }

  for (const a of appeals) {
    await ctx.reply(
      `⚖️ *Banding*\n\nDari: ${a.profiles?.display_name || "Unknown"}\nTipe: ${a.type}\nAlasan:\n${a.reason}`,
      {
        parse_mode: "Markdown",
        ...Markup.inlineKeyboard([
          [
            Markup.button.callback("✅ Setujui", `appeal_ok:${a.id}`),
            Markup.button.callback("❌ Tolak", `appeal_no:${a.id}`),
          ],
        ]),
      }
    );
  }
});

bot.action(/appeal_ok:(.+)/, async (ctx) => {
  if (!isAdmin(ctx)) return;
  const id = ctx.match[1];
  await supabase.from("appeals").update({ status: "approved" }).eq("id", id);
  // TODO: lepas suspend juga
  await ctx.answerCbQuery("Banding disetujui");
  await ctx.editMessageText(ctx.callbackQuery.message.text + "\n\n✅ *DISETUJUI*", {
    parse_mode: "Markdown",
  });
});

bot.action(/appeal_no:(.+)/, async (ctx) => {
  if (!isAdmin(ctx)) return;
  const id = ctx.match[1];
  await supabase.from("appeals").update({ status: "rejected" }).eq("id", id);
  await ctx.answerCbQuery("Banding ditolak");
  await ctx.editMessageText(ctx.callbackQuery.message.text + "\n\n❌ *DITOLAK*", {
    parse_mode: "Markdown",
  });
});

// ========== STATISTIK ==========
bot.hears("📊 Statistik", async (ctx) => {
  if (!isAdmin(ctx)) return;

  const { count: total } = await supabase
    .from("profiles")
    .select("*", { count: "exact", head: true });

  const { count: verified } = await supabase
    .from("profiles")
    .select("*", { count: "exact", head: true })
    .eq("is_verified", true);

  const { count: suspended } = await supabase
    .from("profiles")
    .select("*", { count: "exact", head: true })
    .eq("is_suspended", true);

  const { count: pendingAppeals } = await supabase
    .from("appeals")
    .select("*", { count: "exact", head: true })
    .eq("status", "pending");

  await ctx.reply(
    `📊 *Statistik whyachat*\n\n` +
      `Total Akun: *${total || 0}*\n` +
      `Terverifikasi: *${verified || 0}*\n` +
      `Ditangguhkan: *${suspended || 0}*\n` +
      `Banding Pending: *${pendingAppeals || 0}*`,
    { parse_mode: "Markdown" }
  );
});

bot.hears("🔄 Refresh", (ctx) => ctx.reply("Siap. Pilih menu di bawah."));

// Error handling
bot.catch((err, ctx) => {
  console.error("Bot error:", err);
  ctx.reply("Terjadi error. Cek log server.");
});

bot.launch().then(() => {
  console.log("🤖 whyachat Admin Bot is running...");
});

process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));
