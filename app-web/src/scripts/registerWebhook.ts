import "dotenv/config";
import { bot } from "../lib/bot/bot";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
const webhookUrl = `${APP_URL}/api/telegram/webhook`;
const secret = process.env.TELEGRAM_WEBHOOK_SECRET;

async function main() {
  if (!bot) {
    console.error("Bot tidak diinisialisasi. Cek TELEGRAM_BOT_TOKEN di .env");
    return;
  }
  if (!secret) {
    console.error("TELEGRAM_WEBHOOK_SECRET belum diatur.");
    return;
  }
  await bot.api.setWebhook(webhookUrl, { secret_token: secret });
  console.log(`Webhook berhasil didaftarkan: ${webhookUrl}`);
  const info = await bot.api.getWebhookInfo();
  console.log("Webhook info:", JSON.stringify(info, null, 2));
}

main().catch((e) => {
  console.error("Gagal mendaftarkan webhook:", e);
});
