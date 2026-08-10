// app-web/src/lib/reports/exportService.ts
import ExcelJS from "exceljs";
import { prisma } from "../prisma";
import { rolloverPocketPeriod, getCurrentPeriod } from "../pockets/rollover";

const fmt = (n: unknown) => Number(n ?? 0);

export interface ExportQuery {
  householdId: string;
  memberUserId?: string | null;
  month?: number | null;
  year?: number | null;
}
function periodRange(query: ExportQuery): { start: Date; end: Date; label: string } {
  if (
    query.month &&
    query.year &&
    Number.isInteger(query.month) &&
    query.month >= 1 &&
    query.month <= 12 &&
    Number.isInteger(query.year) &&
    query.year >= 2000 &&
    query.year <= 2100
  ) {
    return {
      start: new Date(query.year, query.month - 1, 1),
      end: new Date(query.year, query.month, 0, 23, 59, 59, 999),
      label: new Date(query.year, query.month - 1, 1).toLocaleDateString("id-ID", { month: "long", year: "numeric" }),
    };
  }
  const now = getCurrentPeriod();
  return {
    start: now.startDate,
    end: now.endDate,
    label: now.startDate.toLocaleDateString("id-ID", { month: "long", year: "numeric" }),
  };
}

export async function buildFinancialWorkbook(query: ExportQuery): Promise<{ buffer: Buffer; filename: string }> {
  const { start, end, label } = periodRange(query);

  const isMember = Boolean(query.memberUserId);
  const txWhere = {
    householdId: query.householdId,
    ...(isMember && query.memberUserId ? { userId: query.memberUserId } : {}),
    deletedAt: null,
    date: { gte: start, lte: end },
  };

  const [transactions, wallets, pocketsRaw] = await Promise.all([
    prisma.transaction.findMany({
      where: txWhere,
      include: {
        user: { select: { name: true, email: true } },
        wallet: { select: { name: true } },
        category: { select: { name: true, type: true } },
        pocket: { select: { name: true } },
      },
      orderBy: [{ date: "asc" }],
    }),
    prisma.wallet.findMany({
      where: { householdId: query.householdId, deletedAt: null },
      orderBy: { name: "asc" },
    }),
    prisma.pocket.findMany({
      where: { householdId: query.householdId, deletedAt: null },
      include: { user: { select: { name: true } } },
      orderBy: { name: "asc" },
    }),
  ]);

  const totalIncome = transactions.filter((t) => t.type === "INCOME").reduce((a, t) => a + fmt(t.amount), 0);
  const totalExpense = transactions.filter((t) => t.type === "EXPENSE").reduce((a, t) => a + fmt(t.amount), 0);
  const netCashFlow = totalIncome - totalExpense;

  const pockets = await Promise.all(
    pocketsRaw.map(async (p) => {
      const period = await rolloverPocketPeriod(p);
      const agg = await prisma.transaction.aggregate({
        _sum: { amount: true },
        where: {
          pocketId: p.id,
          type: "EXPENSE",
          deletedAt: null,
          date: { gte: period.startDate, lte: period.endDate },
        },
      });
      return { ...p, usedAmount: fmt(agg._sum.amount) };
    })
  );

  const wb = new ExcelJS.Workbook();
  wb.creator = "Keuangan Keluarga App";
  wb.created = new Date();

  // ── Sheet 1: Ringkasan ─────────────────────────────────────────
  const wsSummary = wb.addWorksheet("Ringkasan", { views: [{ state: "frozen", ySplit: 2 }] });
  wsSummary.columns = [
    { header: "Metrik", key: "metric", width: 34 },
    { header: "Nilai (IDR)", key: "value", width: 24 },
  ];
  wsSummary.getRow(1).eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E5AFA" } };
    cell.alignment = { vertical: "middle", horizontal: "center" };
  });
  const summaryRows = [
    { metric: `Periode Laporan`, value: label },
    { metric: "Total Pemasukan", value: fmt(totalIncome) },
    { metric: "Total Pengeluaran", value: fmt(totalExpense) },
    { metric: "Net Cash Flow", value: fmt(netCashFlow) },
    { metric: "Jumlah Transaksi", value: transactions.length },
    { metric: "Total Saldo Wallet (Semua Rekening)", value: fmt(wallets.reduce((a, w) => a + fmt(w.balance), 0)) },
  ];
  summaryRows.forEach((r, i) => {
    const row = wsSummary.addRow(r);
    row.getCell(2).numFmt = "#,##0";
    if (i % 2 === 0) {
      row.eachCell((cell) => (cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5FF" } }));
    }
  });
  const cashRow = wsSummary.addRow({ metric: "Saldo Wallet per Rekening", value: "" });
  cashRow.getCell(1).font = { bold: true };
  wsSummary.addRow({ metric: "", value: "" });
  wallets.forEach((w) => {
    const row = wsSummary.addRow({ metric: `  • ${w.name}`, value: fmt(w.balance) });
    row.getCell(2).numFmt = "#,##0";
  });
  wsSummary.addRow({ metric: "", value: "" });
  const pocketHeader = wsSummary.addRow({ metric: "Kantong (Limit / Terpakai)", value: "" });
  pocketHeader.getCell(1).font = { bold: true };
  pockets.forEach((p) => {
    const row = wsSummary.addRow({ metric: `  • ${p.name}${p.user ? ` (${p.user.name})` : " (Bersama)"}`, value: `${fmt(p.limitAmount).toLocaleString("id-ID")} / ${fmt(p.usedAmount).toLocaleString("id-ID")}` });
    row.getCell(2).alignment = { horizontal: "left" };
  });

  // ── Sheet 2: Transaksi ─────────────────────────────────────────
  const wsTx = wb.addWorksheet("Transaksi", { views: [{ state: "frozen", ySplit: 1 }] });
  wsTx.columns = [
    { header: "Tanggal", key: "date", width: 20 },
    { header: "Jenis", key: "type", width: 14 },
    { header: "Nominal (IDR)", key: "amount", width: 18 },
    { header: "Kategori", key: "category", width: 22 },
    { header: "Wallet / Rekening", key: "wallet", width: 20 },
    { header: "Kantong", key: "pocket", width: 20 },
    { header: "Pencatat", key: "user", width: 22 },
    { header: "Deskripsi", key: "description", width: 36 },
    { header: "Status", key: "status", width: 14 },
    { header: "Sumber", key: "source", width: 16 },
  ];
  wsTx.getRow(1).eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E5AFA" } };
    cell.alignment = { vertical: "middle", horizontal: "center" };
  });
  transactions.forEach((t) => {
    const row = wsTx.addRow({
      date: t.date,
      type: t.type === "INCOME" ? "Pemasukan" : "Pengeluaran",
      amount: fmt(t.amount),
      category: t.category.name,
      wallet: t.wallet.name,
      pocket: t.pocket?.name || "Tanpa Kantong",
      user: t.user.name || t.user.email || "—",
      description: t.description || "",
      status: t.status,
      source: t.source || "MANUAL",
    });
    row.getCell(1).numFmt = "dd-mm-yyyy";
    row.getCell(3).numFmt = "#,##0";
    row.getCell(2).font = { color: { argb: t.type === "INCOME" ? "FF16A34A" : "FFDC2626" }, bold: true };
  });

  // ── Sheet 3: Rekap Kantong ─────────────────────────────────────
  const wsPocket = wb.addWorksheet("Rekap Kantong", { views: [{ state: "frozen", ySplit: 1 }] });
  wsPocket.columns = [
    { header: "Nama Kantong", key: "name", width: 26 },
    { header: "Pemilik", key: "owner", width: 24 },
    { header: "Limit Bulanan (IDR)", key: "limit", width: 22 },
    { header: "Terpakai (IDR)", key: "used", width: 22 },
    { header: "Sisa Jatah (IDR)", key: "remaining", width: 22 },
    { header: "% Terpakai", key: "percent", width: 14 },
  ];
  wsPocket.getRow(1).eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E5AFA" } };
    cell.alignment = { vertical: "middle", horizontal: "center" };
  });
  pockets.forEach((p) => {
    const limit = fmt(p.limitAmount);
    const used = fmt(p.usedAmount);
    const remaining = limit - used;
    const percent = limit > 0 ? (used / limit) * 100 : 0;
    const row = wsPocket.addRow({
      name: p.name,
      owner: p.user?.name || "Seluruh Anggota Keluarga",
      limit,
      used,
      remaining,
      percent: `${percent.toFixed(0)}%`,
    });
    row.getCell(3).numFmt = "#,##0";
    row.getCell(4).numFmt = "#,##0";
    row.getCell(5).numFmt = "#,##0";
    row.getCell(5).font = { color: { argb: remaining < 0 ? "FFDC2626" : "FF16A34A" }, bold: true };
  });

  const safeLabel = label.toLowerCase().replace(/[^a-z0-9]+/gi, "_");
  const buffer = await wb.xlsx.writeBuffer();
  return { buffer: Buffer.from(buffer), filename: `Laporan_Keuangan_Keluarga_${safeLabel}.xlsx` };
}
