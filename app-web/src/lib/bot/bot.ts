import { Bot } from "grammy";
import { registerBotHandlers } from "./handlers";

const token = process.env.TELEGRAM_BOT_TOKEN;

if (!token) {
  console.warn("TELEGRAM_BOT_TOKEN belum diatur. Bot tidak aktif.");
}

export const bot = token ? new Bot(token) : null;

if (bot) {
  registerBotHandlers(bot);
}
