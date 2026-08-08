import { NextRequest, NextResponse } from "next/server";
import { bot } from "@/lib/bot/bot";

export async function POST(req: NextRequest) {
  if (!bot) {
    return NextResponse.json({ ok: false, error: "Bot tidak dikonfigurasi" }, { status: 500 });
  }

  const secret = req.headers.get("x-telegram-bot-api-secret-token");
  if (secret !== process.env.TELEGRAM_WEBHOOK_SECRET) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const update = await req.json();
    await bot.handleUpdate(update);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Telegram webhook error:", err);
    return NextResponse.json({ ok: false, error: "Internal error" }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    botConfigured: Boolean(bot),
    hint: "Webhook menerima POST dari Telegram dengan header x-telegram-bot-api-secret-token.",
  });
}
