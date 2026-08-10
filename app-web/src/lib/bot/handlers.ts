import { Bot, InlineKeyboard, Context } from "grammy";
import { prisma } from "../prisma";
import { findUserByTelegramId } from "./userService";
import { getPending, removePending, setPending, clearPendingByUser, getEditSession, setEditSession, removeEditSession } from "./pendingStore";
import { createTransaction, getPocketUsage, updateTransactionField, TransactionError } from "../transactions/service";
import { parseTextTransaction } from "../ai/parseTextTransaction";
import { checkPocketOverBudget } from "./recapService";
import type { AiParseContext } from "../../types/ai";
import type { PendingTransaction } from "./pendingStore";

const fmt = (n: number) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);

async function loadAiContext(householdId: string, userId: string): Promise<AiParseContext> {
  const [wallets, pockets, categories] = await Promise.all([
    prisma.wallet.findMany({ where: { householdId, deletedAt: null }, select: { name: true } }),
    prisma.pocket.findMany({ where: { householdId, deletedAt: null, OR: [{ userId }, { userId: null }] }, select: { name: true } }),
    prisma.category.findMany({ where: { householdId, deletedAt: null }, select: { name: true } }),
  ]);
  return {
    wallets: wallets.map((w) => w.name),
    pockets: pockets.map((p) => p.name),
    categories: categories.map((c) => c.name),
  };
}

async function resolveByName(
  householdId: string,
  kind: "wallet" | "pocket" | "category",
  name: string,
  userId?: string
): Promise<{ id: string; name: string } | null> {
  if (kind === "wallet") {
    return prisma.wallet.findFirst({ where: { householdId, name, deletedAt: null }, select: { id: true, name: true } });
  }
  if (kind === "pocket") {
    return prisma.pocket.findFirst({ where: { householdId, name, deletedAt: null, OR: userId ? [{ userId }, { userId: null }] : [{ userId: null }] }, select: { id: true, name: true } });
  }
  return prisma.category.findFirst({ where: { householdId, name, deletedAt: null }, select: { id: true, name: true } });
}

export function registerBotHandlers(bot: Bot) {
  bot.command("start", async (ctx: Context) => {
    const telegramId = String(ctx.from?.id ?? "");
    const user = await findUserByTelegramId(telegramId);
    if (user) {
      await ctx.reply(`Selamat datang kembali, ${user.name || "anggota"}! 👋\nKirim teks transaksi (contoh: "beli kopi 25rb BCA") atau foto struk untuk mencatat.`);
    } else {
      await ctx.reply(
        `Halo! 👋 Bot Pencatatan Keuangan Keluarga.\n\nUntuk mulai, tautkan akunmu:\n1. Buka dashboard: ${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/settings\n2. Gunakan perintah /link <email> untuk menautkan akun ke Telegram ini.`
      );
    }
  });

  bot.command("link", async (ctx: Context) => {
    const telegramId = String(ctx.from?.id ?? "");
    const email = typeof ctx.match === "string" ? ctx.match.trim() : "";
    if (!email) {
      await ctx.reply("Format: /link <email>. Contoh: /link nama@email.com");
      return;
    }
    const { linkTelegramToUser } = await import("./userService");
    const result = await linkTelegramToUser(telegramId, email);
    if (!result) {
      await ctx.reply("Email tidak ditemukan. Pastikan email sudah terdaftar di aplikasi web terlebih dahulu.");
      return;
    }
    if (result.previousName) {
      await ctx.reply(
        `✅ Tautan akun diperbarui!\n\nSebelumnya tertaut ke: ${result.previousName}\nSekarang tertaut ke: ${result.linked.name} (${email})\n\nAkun ini akan otomatis diingat. Kamu bisa langsung mencatat transaksi tanpa perlu /link lagi.`
      );
    } else {
      await ctx.reply(
        `✅ Berhasil tertaut! 👋 Halo, ${result.linked.name} (${email}).\n\nAkun ini akan otomatis diingat untuk pencatatan berikutnya. Kirim teks transaksi atau foto struk untuk mulai.`
      );
    }
  });

  bot.command("setgroup", async (ctx: Context) => {
    const telegramId = String(ctx.from?.id ?? "");
    const chat = ctx.chat;

    if (!chat || chat.type === "private") {
      await ctx.reply("⚠️ Command /setgroup hanya bisa digunakan di dalam Grup Telegram keluarga.");
      return;
    }

    const user = await findUserByTelegramId(telegramId);
    if (!user || user.role !== "ADMIN") {
      await ctx.reply("⚠️ Hanya Admin (Kepala Keluarga) yang dapat menautkan grup ini.");
      return;
    }

    await prisma.household.update({
      where: { id: user.householdId },
      data: { groupChatId: String(chat.id) },
    });

    await ctx.reply(
      `✅ Grup ini berhasil ditautkan dengan keluarga Anda!\n\n` +
      `Rekap pengeluaran & notifikasi batas anggaran akan dikirim ke grup ini.`
    );
  });

  bot.command("cancel", async (ctx: Context) => {
    const key = ctx.chat?.id ?? Number(ctx.from?.id ?? 0);
    removePending(key);
    removeEditSession(key);
    await ctx.reply("Transaksi dibatalkan.");
  });

  bot.command("settings", async (ctx: Context) => {
    const telegramId = String(ctx.from?.id ?? "");
    const user = await findUserByTelegramId(telegramId);
    if (!user) {
      await ctx.reply("Akun Telegram belum tertaut. Gunakan /link <email> terlebih dahulu.");
      return;
    }
    await sendSettings(ctx, user.id);
  });

  bot.command("edit", async (ctx: Context) => {
    const telegramId = String(ctx.from?.id ?? "");
    const key = ctx.chat?.id ?? Number(ctx.from?.id ?? 0);
    const user = await findUserByTelegramId(telegramId);
    if (!user) {
      await ctx.reply("Akun Telegram belum tertaut. Gunakan /link <email> terlebih dahulu.");
      return;
    }

    const lastTx = await prisma.transaction.findFirst({
      where: { userId: user.id, householdId: user.householdId, deletedAt: null },
      orderBy: { createdAt: "desc" },
      include: { wallet: true, category: true, pocket: true },
    });

    if (!lastTx) {
      await ctx.reply("Belum ada transaksi yang bisa dikoreksi.");
      return;
    }

    const kb = new InlineKeyboard()
      .text("💰 Nominal", "edit:amount").text("👛 Wallet", "edit:wallet").row()
      .text("🏷️ Kategori", "edit:category").text("📦 Kantong", "edit:pocket").row()
      .text("📝 Catatan", "edit:description")
      .text("❌ Batal", "edit:cancel");

    await ctx.reply(
      `✏️ Transaksi terakhir:\n\n` +
      `💰 ${fmt(Number(lastTx.amount))} (${lastTx.type === "INCOME" ? "Pemasukan" : "Pengeluaran"})\n` +
      `👛 Wallet: ${lastTx.wallet.name}\n` +
      `🏷️ Kategori: ${lastTx.category.name}\n` +
      `📦 Kantong: ${lastTx.pocket?.name || "Tanpa Kantong"}\n` +
      (lastTx.description ? `📝 Catatan: ${lastTx.description}\n` : "") +
      `\nPilih bagian yang ingin dikoreksi:`,
      { reply_markup: kb }
    );
  });

  // ===== Pencatatan transaksi via teks (Task 3.2) =====
  bot.on("message:text", async (ctx: Context) => {
    const text = ctx.message?.text ?? "";
    if (text.startsWith("/")) return;

    const telegramId = String(ctx.from?.id ?? "");
    const key = ctx.chat?.id ?? Number(ctx.from?.id ?? 0);

    const user = await findUserByTelegramId(telegramId);
    if (!user) {
      await ctx.reply("Akun Telegram belum tertaut. Gunakan /link <email> atau hubungkan di dashboard terlebih dahulu.");
      return;
    }

    // Jika sedang dalam sesi edit transaksi, gunakan teks sebagai nilai baru
    const editSession = getEditSession(key);
    if (editSession && editSession.userId === user.id) {
      await applyEditValue(ctx, key, text);
      return;
    }

    await ctx.reply("⏳ Memproses transaksi...");

    const aiContext = await loadAiContext(user.householdId, user.id);
    const parsed = await parseTextTransaction(text, aiContext);

    if (parsed.amount <= 0 || parsed.confidenceScore < 0.7) {
      await ctx.reply(
        "🤔 Saya tidak yakin memahami transaksi tersebut. Coba format yang lebih jelas, contoh:\n- \"beli kopi 25rb BCA kantong jajan\"\n- \"gaji 5 juta ke Mandiri\""
      );
      return;
    }

    const walletName = parsed.walletName;
    const pocketName = parsed.pocketName;
    const categoryName = parsed.categoryName;

    const wallet = walletName
      ? await resolveByName(user.householdId, "wallet", walletName)
      : null;
    const pocket = pocketName
      ? await resolveByName(user.householdId, "pocket", pocketName, user.id)
      : null;
    const category = categoryName
      ? await resolveByName(user.householdId, "category", categoryName)
      : null;

    const pendingFields: ("wallet" | "pocket" | "category")[] = [];
    if (!wallet) pendingFields.push("wallet");
    if (!category) pendingFields.push("category");
    if (parsed.type === "EXPENSE" && !pocket) pendingFields.push("pocket");

    setPending(key, {
      chatId: key,
      telegramUserId: telegramId,
      linkedUser: { id: user.id, name: user.name, role: user.role, householdId: user.householdId },
      amount: parsed.amount,
      type: parsed.type,
      walletId: wallet ? (wallet as { id: string }).id : undefined,
      walletName: wallet ? (wallet as { name: string }).name : undefined,
      pocketId: pocket ? (pocket as { id: string }).id : undefined,
      pocketName: pocket ? (pocket as { name: string }).name : undefined,
      categoryId: category ? (category as { id: string }).id : undefined,
      categoryName: category ? (category as { name: string }).name : undefined,
      description: parsed.description ?? text,
      confidenceScore: parsed.confidenceScore,
      pendingFields,
      rawInput: text,
    });

    if (pendingFields.length > 0) {
      await ctx.reply("⚠️ Informasi transaksi belum lengkap. Silakan pilih/klarifikasi berikut ini:");
      await sendClarification(ctx, key);
      return;
    }

    await sendConfirmation(ctx, key);
  });

  // ===== Handle callback query (Ya/Tidak & pilihan klarifikasi) =====
  bot.on("callback_query:data", async (ctx: Context) => {
    const data = ctx.callbackQuery?.data ?? "";
    const key = ctx.chat?.id ?? Number(ctx.from?.id ?? 0);

    if (data.startsWith("txn:yes")) {
      await handleConfirm(ctx, key);
      return;
    }
    if (data.startsWith("txn:no")) {
      removePending(key);
      await ctx.answerCallbackQuery({ text: "Transaksi dibatalkan" });
      await ctx.reply("Transaksi dibatalkan.");
      return;
    }
    if (data.startsWith("clar:")) {
      await handleClarification(ctx, key, data);
      return;
    }
    if (data.startsWith("edit:")) {
      await handleEditSelection(ctx, key, data);
      return;
    }
    if (data.startsWith("settings:")) {
      await handleSettingsToggle(ctx, key, data);
      return;
    }

    await ctx.answerCallbackQuery({ text: "Perintah tidak dikenali" });
  });

  // ===== Pencatatan transaksi via foto struk (Task 3.3) =====
  bot.on("message:photo", async (ctx: Context) => {
    const telegramId = String(ctx.from?.id ?? "");
    const key = ctx.chat?.id ?? Number(ctx.from?.id ?? 0);
    const user = await findUserByTelegramId(telegramId);
    if (!user) {
      await ctx.reply("Akun Telegram belum tertaut. Gunakan /link <email> terlebih dahulu.");
      return;
    }
    await ctx.reply("⏳ Menganalisis foto struk...");

    try {
      const photo = ctx.message?.photo?.at(-1);
      if (!photo) return;

      const file = await ctx.api.getFile(photo.file_id);
      const fileUrl = `https://api.telegram.org/file/bot${process.env.TELEGRAM_BOT_TOKEN}/${file.file_path}`;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 30000);
      const resp = await fetch(fileUrl, { signal: controller.signal });
      clearTimeout(timeout);
      if (!resp.ok) {
        throw new Error(`Gagal mengunduh foto struk (status ${resp.status})`);
      }
      const buffer = Buffer.from(await resp.arrayBuffer());

      const { parseReceiptOCR } = await import("../ai/parseReceiptOCR");
      const parsed = await parseReceiptOCR(buffer);

      if (parsed.amount <= 0) {
        await ctx.reply("🤔 Tidak dapat membaca nominal total dari struk ini. Coba kirim foto yang lebih jelas atau catat manual.");
        return;
      }

      const aiContext = await loadAiContext(user.householdId, user.id);
      const walletName = parsed.walletName;
      const categoryName = parsed.categoryName;
      const wallet = walletName ? await resolveByName(user.householdId, "wallet", walletName) : null;
      const category = categoryName ? await resolveByName(user.householdId, "category", categoryName) : null;

      const pendingFields: ("wallet" | "pocket" | "category")[] = [];
      if (!wallet) pendingFields.push("wallet");
      if (!category) pendingFields.push("category");
      pendingFields.push("pocket");

      setPending(key, {
        chatId: key,
        telegramUserId: telegramId,
        linkedUser: { id: user.id, name: user.name, role: user.role, householdId: user.householdId },
        amount: parsed.amount,
        type: "EXPENSE",
        walletId: wallet ? (wallet as { id: string }).id : undefined,
        walletName: wallet ? (wallet as { name: string }).name : undefined,
        categoryId: category ? (category as { id: string }).id : undefined,
        categoryName: category ? (category as { name: string }).name : undefined,
        description: parsed.description ?? `Struk ${parsed.rawInput}`,
        confidenceScore: parsed.confidenceScore,
        pendingFields,
        rawInput: "[foto struk]",
      });

      if (pendingFields.length > 0) {
        await ctx.reply("⚠️ Informasi transaksi belum lengkap. Silakan pilih/klarifikasi berikut ini:");
        await sendClarification(ctx, key);
        return;
      }

      await sendConfirmation(ctx, key);
    } catch (err) {
      console.error("Foto struk error:", err);
      await ctx.reply(
        "❌ Terjadi kendala saat menganalisis foto struk (jaringan atau AI). Coba kirim ulang fotonya, atau catat transaksi manual lewat teks."
      ).catch(() => undefined);
    }
  });
}

async function sendClarification(ctx: Context, key: number) {
  const pending = getPending(key);
  if (!pending) return;

  const labels: Record<string, string> = {
    wallet: "👛 Wallet",
    pocket: "📦 Kantong",
    category: "🏷️ Kategori",
  };

  const messages: string[] = [];
  const kb = new InlineKeyboard();

  for (const field of pending.pendingFields) {
    const choices = await getChoices(pending, field);
    messages.push(`• ${labels[field]}: belum terisi`);

    if (choices.length === 0) {
      if (field === "wallet") {
        await ctx.reply("⚠️ Tidak ada wallet tersedia. Silakan buat wallet terlebih dahulu di dashboard web.");
      } else if (field === "category") {
        await ctx.reply("⚠️ Tidak ada kategori tersedia. Silakan buat kategori terlebih dahulu di dashboard web.");
      }
      continue;
    }

    for (const choice of choices.slice(0, 5)) {
      kb.text(`${labels[field]}: ${choice.label}`, `clar:${field}:${choice.id}`).row();
    }
    if (field === "pocket") {
      kb.text("📦 Tanpa Kantong", `clar:pocket:skip`).row();
    }
  }

  if (messages.length > 0) {
    await ctx.reply("Klik pilihan di bawah ini untuk melengkapi data:\n" + messages.join("\n"), {
      reply_markup: kb,
    });
  }
}

async function getChoices(
  pending: PendingTransaction,
  field: "wallet" | "pocket" | "category"
): Promise<Array<{ id: string; label: string }>> {
  const householdId = pending.linkedUser.householdId;
  if (field === "wallet") {
    const rows = await prisma.wallet.findMany({ where: { householdId, deletedAt: null }, select: { id: true, name: true } });
    return rows.map((r) => ({ id: r.id, label: r.name }));
  }
  if (field === "category") {
    const rows = await prisma.category.findMany({ where: { householdId, deletedAt: null }, select: { id: true, name: true } });
    return rows.map((r) => ({ id: r.id, label: r.name }));
  }
  const rows = await prisma.pocket.findMany({
    where: { householdId, deletedAt: null, OR: [{ userId: pending.linkedUser.id }, { userId: null }] },
    select: { id: true, name: true },
  });
  return rows.map((r) => ({ id: r.id, label: r.name }));
}

async function handleClarification(ctx: Context, key: number, data: string) {
  const [, field, id] = data.split(":");
  const pending = getPending(key);
  if (!pending) {
    await ctx.answerCallbackQuery({ text: "Sesi kadaluarsa" });
    return;
  }

  if (field === "pocket" && id === "skip") {
    pending.pocketId = undefined;
    pending.pocketName = undefined;
    pending.skipPocket = true;
    pending.pendingFields = pending.pendingFields.filter((f) => f !== "pocket");
  } else if (field === "wallet") {
    const wallet = await prisma.wallet.findFirst({ where: { id, householdId: pending.linkedUser.householdId, deletedAt: null }, select: { id: true, name: true } });
    if (wallet) {
      pending.walletId = wallet.id;
      pending.walletName = wallet.name;
      pending.pendingFields = pending.pendingFields.filter((f) => f !== "wallet");
    }
  } else if (field === "pocket") {
    const pocket = await prisma.pocket.findFirst({ where: { id, deletedAt: null, OR: [{ userId: pending.linkedUser.id }, { userId: null }] }, select: { id: true, name: true } });
    if (pocket) {
      pending.pocketId = pocket.id;
      pending.pocketName = pocket.name;
      pending.pendingFields = pending.pendingFields.filter((f) => f !== "pocket");
    }
  } else if (field === "category") {
    const category = await prisma.category.findFirst({ where: { id, householdId: pending.linkedUser.householdId, deletedAt: null }, select: { id: true, name: true } });
    if (category) {
      pending.categoryId = category.id;
      pending.categoryName = category.name;
      pending.pendingFields = pending.pendingFields.filter((f) => f !== "category");
    }
  }

  setPending(key, pending);
  await ctx.answerCallbackQuery({ text: "Tersimpan ✓" });

  if (pending.pendingFields.length > 0) {
    await sendClarification(ctx, key);
  } else {
    await sendConfirmation(ctx, key);
  }
}

async function sendConfirmation(ctx: Context, key: number) {
  const pending = getPending(key);
  if (!pending) return;

  const pocketDisplay = pending.pocketName || (pending.skipPocket ? "Tanpa Kantong" : "—");
  const summary =
    `🧾 Ringkasan Transaksi\n\n` +
    `💰 Nominal: ${fmt(pending.amount)}\n` +
    `📂 Tipe: ${pending.type === "INCOME" ? "Pemasukan" : "Pengeluaran"}\n` +
    `👛 Wallet: ${pending.walletName || "—"}\n` +
    `📦 Kantong: ${pocketDisplay}\n` +
    `🏷️ Kategori: ${pending.categoryName || "—"}\n` +
    (pending.description ? `📝 Catatan: ${pending.description}\n` : "") +
    (pending.confidenceScore ? `🎯 Keyakinan: ${Math.round(pending.confidenceScore * 100)}%\n` : "") +
    `\nSimpan transaksi ini?`;

  const kb = new InlineKeyboard()
    .text("✅ Ya, Simpan", "txn:yes")
    .text("❌ Batal", "txn:no");

  await ctx.reply(summary, { reply_markup: kb });
}

async function handleConfirm(ctx: Context, key: number) {
  const pending = getPending(key);
  if (!pending) {
    await ctx.answerCallbackQuery({ text: "Sesi kadaluarsa" });
    await ctx.reply("Sesi transaksi sudah kadaluarsa. Silakan kirim ulang transaksinya.");
    return;
  }

  if (!pending.walletId || !pending.categoryId) {
    await ctx.answerCallbackQuery({ text: "Data belum lengkap" });
    await sendClarification(ctx, key);
    return;
  }

  try {
    const { transaction } = await createTransaction({
      householdId: pending.linkedUser.householdId,
      userId: pending.linkedUser.id,
      walletId: pending.walletId,
      categoryId: pending.categoryId,
      pocketId: pending.pocketId,
      amount: pending.amount,
      type: pending.type,
      description: pending.description,
      subType: pending.rawInput.toLowerCase().includes("refund") ? "REFUND" : undefined,
      source: "TELEGRAM_AI",
      confidenceScore: pending.confidenceScore,
    });

    const pocketUsage = await getPocketUsage(pending.linkedUser.householdId, pending.pocketId);

    let reply =
      `✅ Transaksi berhasil dicatat!\n\n` +
      `💰 Nominal: ${fmt(pending.amount)}\n` +
      `🏷️ Kategori: ${pending.categoryName || "—"}\n` +
      `👛 Wallet: ${pending.walletName || "—"}\n`;

    if (pocketUsage) {
      const remaining = pocketUsage.limitAmount - pocketUsage.usedAmount;
      reply +=
        `\n📦 Kantong: ${pending.pocketName}\n` +
        `   Terpakai: ${fmt(pocketUsage.usedAmount)} / ${fmt(pocketUsage.limitAmount)}\n` +
        (remaining < 0
          ? `   ⚠️ Melebihi limit sebesar ${fmt(Math.abs(remaining))}`
          : `   Sisa jatah: ${fmt(remaining)}`);
    }

    await ctx.answerCallbackQuery({ text: "Transaksi disimpan" });
    await ctx.reply(reply);

    if (pending.pocketId) {
      try {
        await checkPocketOverBudget(ctx.api, {
          householdId: pending.linkedUser.householdId,
          pocketId: pending.pocketId,
          pocketName: pending.pocketName,
          userName: pending.linkedUser.name,
        });
      } catch (e) {
        console.error("Over-budget check error:", e);
      }
    }

    removePending(key);
  } catch (err) {
    const message = err instanceof TransactionError ? err.message : "Terjadi kesalahan internal.";
    await ctx.answerCallbackQuery({ text: "Gagal menyimpan" });
    await ctx.reply(`❌ Gagal menyimpan transaksi.\n${message}`);
    clearPendingByUser(pending.telegramUserId);
  }
}

// ===== Task 3.5: Pengaturan Notifikasi (/settings) =====
async function sendSettings(ctx: Context, userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { notifyWeekly: true, notifyMonthly: true },
  });
  if (!user) {
    await ctx.reply("Data user tidak ditemukan.");
    return;
  }

  const kb = new InlineKeyboard()
    .text(`${user.notifyWeekly ? "✅" : "⬜"} Rekap Mingguan`, "settings:weekly").row()
    .text(`${user.notifyMonthly ? "✅" : "⬜"} Rekap Bulanan`, "settings:monthly").row()
    .text("❌ Tutup", "settings:close");

  await ctx.reply(
    `⚙️ Pengaturan Notifikasi\n\n` +
    `Tap tombol untuk mengaktifkan/menonaktifkan:\n\n` +
    `📅 Rekap Mingguan: ${user.notifyWeekly ? "AKTIF" : "NONAKTIF"}\n` +
    `🗓️ Rekap Bulanan: ${user.notifyMonthly ? "AKTIF" : "NONAKTIF"}`,
    { reply_markup: kb }
  );
}

async function handleSettingsToggle(ctx: Context, key: number, data: string) {
  const [, field] = data.split(":");
  const telegramId = String(ctx.from?.id ?? "");
  const user = await findUserByTelegramId(telegramId);
  if (!user) {
    await ctx.answerCallbackQuery({ text: "Akun belum tertaut" });
    return;
  }

  if (field === "close") {
    await ctx.answerCallbackQuery({ text: "Pengaturan ditutup" });
    return;
  }

  const current = await prisma.user.findUnique({
    where: { id: user.id },
    select: { notifyWeekly: true, notifyMonthly: true },
  });

  if (field === "weekly") {
    await prisma.user.update({ where: { id: user.id }, data: { notifyWeekly: !current?.notifyWeekly } });
  } else if (field === "monthly") {
    await prisma.user.update({ where: { id: user.id }, data: { notifyMonthly: !current?.notifyMonthly } });
  }
  await ctx.answerCallbackQuery({ text: "Pengaturan diperbarui ✓" });
  await sendSettings(ctx, user.id);
}

// ===== Task 3.4: Koreksi Transaksi (/edit) =====
const EDIT_LABELS: Record<string, string> = {
  amount: "💰 Nominal",
  wallet: "👛 Wallet",
  category: "🏷️ Kategori",
  pocket: "📦 Kantong",
  description: "📝 Catatan",
};

async function handleEditSelection(ctx: Context, key: number, data: string) {
  const [, field] = data.split(":");
  const telegramId = String(ctx.from?.id ?? "");
  const user = await findUserByTelegramId(telegramId);
  if (!user) {
    await ctx.answerCallbackQuery({ text: "Akun belum tertaut" });
    return;
  }

  if (field === "cancel") {
    await ctx.answerCallbackQuery({ text: "Koreksi dibatalkan" });
    await ctx.reply("Koreksi dibatalkan.");
    return;
  }

  const lastTx = await prisma.transaction.findFirst({
    where: { userId: user.id, householdId: user.householdId, deletedAt: null },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  if (!lastTx) {
    await ctx.answerCallbackQuery({ text: "Tidak ada transaksi" });
    return;
  }

  setEditSession(key, {
    transactionId: lastTx.id,
    field: field as "amount" | "wallet" | "category" | "pocket" | "description",
    userId: user.id,
    householdId: user.householdId,
  });

  const prompts: Record<string, string> = {
    amount: "Kirim nominal baru. Contoh: 30000, 50rb, 1,5jt",
    wallet: "Kirim nama wallet baru, contoh: BCA, Cash, Mandiri",
    category: "Kirim nama kategori baru, contoh: Makanan, Transportasi",
    pocket: "Kirim nama kantong baru, atau ketik 'skip' untuk Tanpa Kantong",
    description: "Kirim catatan/deskripsi baru",
  };

  await ctx.answerCallbackQuery({ text: "Siap" });
  await ctx.reply(`✏️ ${EDIT_LABELS[field]}\n\n${prompts[field]}\n\n(atau /cancel untuk membatalkan)`);
}

function parseAmountText(text: string): number | null {
  const cleaned = text
    .toLowerCase()
    .replace(/rp\s*/g, "")
    .replace(/\./g, "")
    .replace(/\s+/g, "");
  const match = cleaned.match(/^([\d,.]+)(k|rb|ribu|juta|jt|m)?$/);
  if (!match) return null;
  let num = parseFloat(match[1].replace(/,/g, "."));
  const unit = match[2] || "";
  if (unit === "k" || unit === "rb" || unit === "ribu") num *= 1000;
  if (unit === "juta" || unit === "jt") num *= 1000000;
  if (unit === "m") num *= 1000000;
  return Number.isFinite(num) && num > 0 ? Math.round(num) : null;
}

async function applyEditValue(ctx: Context, key: number, rawText: string) {
  const session = getEditSession(key);
  if (!session) return;

  try {
    let value: string | number = rawText.trim();

    if (session.field === "amount") {
      const parsed = parseAmountText(rawText);
      if (!parsed) {
        await ctx.reply("Format nominal tidak valid. Contoh: 30000, 50rb, 1,5jt");
        return;
      }
      value = parsed;
    } else if (session.field === "wallet") {
      const wallet = await resolveByName(session.householdId, "wallet", rawText.trim());
      if (!wallet) {
        await ctx.reply("Wallet tidak ditemukan. Kirim nama yang benar atau /cancel.");
        return;
      }
      value = wallet.id;
    } else if (session.field === "category") {
      const category = await resolveByName(session.householdId, "category", rawText.trim());
      if (!category) {
        await ctx.reply("Kategori tidak ditemukan. Kirim nama yang benar atau /cancel.");
        return;
      }
      value = category.id;
    } else if (session.field === "pocket") {
      const trimmed = rawText.trim().toLowerCase();
      if (trimmed === "skip" || trimmed === "tanpa") {
        value = "skip";
      } else {
        const pocket = await resolveByName(session.householdId, "pocket", rawText.trim(), session.userId);
        if (!pocket) {
          await ctx.reply("Kantong tidak ditemukan. Kirim nama yang benar, 'skip' untuk Tanpa Kantong, atau /cancel.");
          return;
        }
        value = pocket.id;
      }
    }

    await updateTransactionField(session.transactionId, session.householdId, session.userId, session.field, value);
    removeEditSession(key);
    await ctx.reply(`✅ ${EDIT_LABELS[session.field]} berhasil diperbarui!`);
  } catch (err) {
    const message = err instanceof TransactionError ? err.message : "Terjadi kesalahan internal.";
    await ctx.reply(`❌ Gagal mengoreksi.\n${message}\n\nKetik /cancel untuk membatalkan.`);
  }
}
