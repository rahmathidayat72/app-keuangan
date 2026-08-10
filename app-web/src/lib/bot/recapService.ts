import { Api } from "grammy";
import { prisma } from "../prisma";
import { rolloverPocketPeriod } from "../pockets/rollover";

const fmt = (n: number) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);

export async function generateRecap(
  householdId: string,
  period: "weekly" | "monthly"
): Promise<string> {
  const now = new Date();
  const startDate =
    period === "weekly"
      ? new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
      : new Date(now.getFullYear(), now.getMonth(), 1);

  const [users, incomeAgg, expenseAgg, byCategory, household] = await Promise.all([
    prisma.user.findMany({ where: { householdId, deletedAt: null }, select: { id: true, name: true } }),
    prisma.transaction.aggregate({
      _sum: { amount: true },
      where: { householdId, type: "INCOME", deletedAt: null, date: { gte: startDate } },
    }),
    prisma.transaction.aggregate({
      _sum: { amount: true },
      where: { householdId, type: "EXPENSE", deletedAt: null, date: { gte: startDate } },
    }),
    prisma.transaction.groupBy({
      by: ["categoryId"],
      where: { householdId, type: "EXPENSE", deletedAt: null, date: { gte: startDate } },
      _sum: { amount: true },
      orderBy: { _sum: { amount: "desc" } },
      take: 5,
    }),
    prisma.household.findUnique({ where: { id: householdId } }),
  ]);

  const income = Number(incomeAgg._sum.amount ?? 0);
  const expense = Number(expenseAgg._sum.amount ?? 0);
  const balance = income - expense;

  const categoryIds = byCategory.map((c) => c.categoryId);
  const categories = await prisma.category.findMany({
    where: { id: { in: categoryIds } },
    select: { id: true, name: true },
  });
  const catMap = new Map(categories.map((c) => [c.id, c.name]));

  const lines: string[] = [];
  lines.push(`📊 Rekap ${period === "weekly" ? "Mingguan" : "Bulanan"} Keuangan`);
  lines.push(`🏠 ${household?.name ?? "Keluarga"}`);
  lines.push(`🗓️ ${startDate.toLocaleDateString("id-ID")} - ${now.toLocaleDateString("id-ID")}`);
  lines.push("");
  lines.push(`💰 Total Pemasukan: ${fmt(income)}`);
  lines.push(`💸 Total Pengeluaran: ${fmt(expense)}`);
  lines.push(`📈 Saldo: ${fmt(balance)}`);
  lines.push("");
  lines.push("📂 Kategori Pengeluaran Teratas:");
  if (byCategory.length === 0) {
    lines.push("   (Belum ada pengeluaran pada periode ini)");
  } else {
    for (const c of byCategory) {
      lines.push(`   • ${catMap.get(c.categoryId) ?? "Lainnya"}: ${fmt(Number(c._sum.amount ?? 0))}`);
    }
  }
  lines.push("");
  lines.push(`👥 Anggota: ${users.map((u) => u.name).join(", ") || "-"}`);

  return lines.join("\n");
}

export async function broadcastRecap(
  api: Api,
  householdId: string,
  period: "weekly" | "monthly"
): Promise<number> {
  const household = await prisma.household.findFirst({
    where: { id: householdId, deletedAt: null, groupChatId: { not: null } },
  });
  if (!household?.groupChatId) return 0;

  const text = await generateRecap(householdId, period);
  await api.sendMessage(household.groupChatId, text);
  return 1;
}

export async function checkPocketOverBudget(
  api: Api,
  opts: { householdId: string; pocketId?: string; pocketName?: string; userName?: string | null }
): Promise<boolean> {
  if (!opts.pocketId) return false;

  const household = await prisma.household.findFirst({
    where: { id: opts.householdId, groupChatId: { not: null } },
  });
  if (!household?.groupChatId) return false;

  const pocket = await prisma.pocket.findFirst({
    where: { id: opts.pocketId, householdId: opts.householdId, deletedAt: null },
  });
  if (!pocket) return false;

  // Auto-rollover periode bulanan agar alert over-budget memakai periode berjalan
  const period = await rolloverPocketPeriod(pocket);

  const aggregation = await prisma.transaction.aggregate({
    _sum: { amount: true },
    where: {
      pocketId: opts.pocketId,
      type: "EXPENSE",
      deletedAt: null,
      date: { gte: period.startDate, lte: period.endDate },
    },
  });

  const used = Number(aggregation._sum.amount ?? 0);
  const limit = Number(pocket.limitAmount);

  if (used > limit) {
    await api.sendMessage(
      household.groupChatId,
      `⚠️ *ALERT OVER-BUDGET!*\n\n` +
        `Anggota *${opts.userName || "anggota"}* telah melebihi limit kantong *${opts.pocketName || pocket.name}*!\n` +
        `💰 Limit: ${fmt(limit)}\n` +
        `💸 Terpakai: ${fmt(used)} *(Over ${fmt(used - limit)})*`,
      { parse_mode: "Markdown" }
    );
    return true;
  }

  if (used >= limit * 0.75) {
    await api.sendMessage(
      household.groupChatId,
      `⚠️ *PERINGATAN KANTONG*\n\n` +
        `Kantong *${opts.pocketName || pocket.name}* milik *${opts.userName || "anggota"}* telah mencapai 75% limit.\n` +
        `Terpakai: ${fmt(used)} / ${fmt(limit)}`,
      { parse_mode: "Markdown" }
    );
  }

  return false;
}

export async function sendFrugalAppreciation(
  api: Api,
  householdId: string
): Promise<number> {
  const household = await prisma.household.findFirst({
    where: { id: householdId, deletedAt: null, groupChatId: { not: null } },
  });
  if (!household?.groupChatId) return 0;

  const now = new Date();
  const startDate = new Date(now.getFullYear(), now.getMonth(), 1);

  const pockets = await prisma.pocket.findMany({
    where: { householdId, deletedAt: null, userId: { not: null } },
    include: { user: { select: { name: true } } },
  });

  let count = 0;
  for (const pocket of pockets) {
    const aggregation = await prisma.transaction.aggregate({
      _sum: { amount: true },
      where: {
        pocketId: pocket.id,
        type: "EXPENSE",
        deletedAt: null,
        date: { gte: startDate },
      },
    });
    const used = Number(aggregation._sum.amount ?? 0);
    const limit = Number(pocket.limitAmount);

    if (limit > 0 && used <= limit * 0.8) {
      await api.sendMessage(
        household.groupChatId,
        `🎉 *APRESIASI HEMAT!*\n\n` +
          `Selamat kepada *${pocket.user?.name || "anggota"}* yang berhasil menjaga kantong *${pocket.name}* tetap hemat! 👏\n` +
          `💰 Limit: ${fmt(limit)}\n` +
          `💸 Terpakai: ${fmt(used)}\n` +
          `💚 Sisa: ${fmt(limit - used)}`,
        { parse_mode: "Markdown" }
      );
      count++;
    }
  }

  return count;
}
