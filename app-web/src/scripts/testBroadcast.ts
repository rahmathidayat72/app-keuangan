import "dotenv/config";
import { bot } from "../lib/bot/bot";
import { prisma } from "../lib/prisma";
import { generateRecap, broadcastRecap, sendFrugalAppreciation } from "../lib/bot/recapService";

async function main() {
  if (!bot) {
    console.error("Bot tidak diinisialisasi. Cek TELEGRAM_BOT_TOKEN di .env");
    return;
  }

  const household = await prisma.household.findFirst({
    where: { deletedAt: null, groupChatId: { not: null } },
  });

  if (!household) {
    console.error("Tidak ada household dengan groupChatId. Gunakan /setgroup di grup Telegram terlebih dahulu.");
    return;
  }

  const args = process.argv.slice(2);
  const mode = args[0] || "weekly";

  if (mode === "apresiasi") {
    const count = await sendFrugalAppreciation(bot.api, household.id);
    console.log(`Apresiasi hemat dikirim: ${count} pesan.`);
  } else if (mode === "monthly") {
    const text = await generateRecap(household.id, "monthly");
    console.log("=== PREVIEW REKAP BULANAN ===");
    console.log(text);
  } else {
    const text = await generateRecap(household.id, "weekly");
    console.log("=== PREVIEW REKAP MINGGUAN ===");
    console.log(text);
  }
}

main().catch((e) => {
  console.error("Test broadcast error:", e);
  process.exit(1);
});
