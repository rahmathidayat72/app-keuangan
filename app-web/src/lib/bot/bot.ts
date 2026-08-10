import dns from "node:dns";
import { Bot } from "grammy";
import { registerBotHandlers } from "./handlers";

// Paksa resolusi DNS IPv4-first agar fetch ke Telegram/OpenRouter tidak
// menggantung timeout (dual-stack IPv6 issue pada beberapa jaringan).
dns.setDefaultResultOrder("ipv4first");

const token = process.env.TELEGRAM_BOT_TOKEN;

if (!token) {
  console.warn("TELEGRAM_BOT_TOKEN belum diatur. Bot tidak aktif.");
}

export const bot = token ? new Bot(token) : null;

if (bot) {
  // Error handler global: mencegah proses bot mati saat error jaringan/AI,
  // dan memberi tahu user bahwa ada kendala.
  bot.catch((err) => {
    console.error("[bot] Error saat memproses update:", err.error ?? err);
    try {
      void err.ctx.reply(
        "⚠️ Maaf, terjadi kendala sementara (jaringan/AI). Silakan coba kirim ulang pesan Anda."
      );
    } catch {
      // abaikan jika balasan gagal
    }
  });

  registerBotHandlers(bot);
}