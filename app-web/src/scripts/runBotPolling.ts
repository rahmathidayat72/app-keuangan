import "dotenv/config";
import { bot } from "../lib/bot/bot";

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
