import "dotenv/config";
import dns from "node:dns";
import { bot } from "../lib/bot/bot";

// Paksa resolusi DNS IPv4-first agar fetch ke Telegram/OpenRouter tidak
// menggantung timeout (dual-stack IPv6 issue pada beberapa jaringan).
dns.setDefaultResultOrder("ipv4first");

async function main() {
  if (!bot) {
    console.error("Bot tidak diinisialisasi. Cek TELEGRAM_BOT_TOKEN di .env");
    return;
  }
  console.log("Bot polling aktif. Tekan Ctrl+C untuk berhenti.");
  await bot.start();
}

main().catch((e) => {
  console.error("Bot polling error:", e);
  process.exit(1);
});
