import { prisma } from "../prisma";
import { rolloverPocketPeriod } from "../pockets/rollover";
import type { CategoryType, TransactionStatus, TransactionSubType } from "@prisma/client";

export interface CreateTransactionInput {
  householdId: string;
  userId: string;
  walletId: string;
  categoryId: string;
  pocketId?: string;
  amount: number;
  type: CategoryType;
  description?: string;
  date?: Date;
  subType?: TransactionSubType;
  source?: string;
  status?: TransactionStatus;
  confidenceScore?: number;
}

export class TransactionError extends Error {}

export async function createTransaction(
  input: CreateTransactionInput
): Promise<{ transaction: unknown }> {
  const numAmount = Number(input.amount);
  const effectiveType: CategoryType =
    input.subType === "REFUND" ? "INCOME" : input.type;

  if (numAmount <= 0) {
    throw new TransactionError("Jumlah transaksi harus lebih besar dari 0.");
  }

  const wallet = await prisma.wallet.findFirst({
    where: { id: input.walletId, householdId: input.householdId, deletedAt: null },
  });
  if (!wallet) {
    throw new TransactionError("Wallet tidak ditemukan.");
  }

  if (effectiveType === "EXPENSE" && Number(wallet.balance) < numAmount) {
    throw new TransactionError(
      `SALDO_INSUFFICIENT: Saldo dompet ${wallet.name} tidak mencukupi.`
    );
  }

  const category = await prisma.category.findFirst({
    where: { id: input.categoryId, householdId: input.householdId, deletedAt: null },
  });
  if (!category) {
    throw new TransactionError("Kategori tidak ditemukan.");
  }

  // Aturan Domain Kategori Lintas Tipe (PRD 6.1)
  if (effectiveType !== category.type) {
    throw new TransactionError(
      `CATEGORY_TYPE_MISMATCH: Kategori "${category.name}" bertipe ${category.type} tidak cocok untuk transaksi ${effectiveType}.`
    );
  }

  const transaction = await prisma.$transaction(async (tx) => {
    const created = await tx.transaction.create({
      data: {
        householdId: input.householdId,
        userId: input.userId,
        walletId: input.walletId,
        categoryId: input.categoryId,
        pocketId: input.pocketId || null,
        amount: numAmount,
        type: effectiveType,
        description: input.description || null,
        date: input.date || new Date(),
        subType: input.subType || null,
        source: input.source || "TELEGRAM_AI",
        status: input.status || "COMPLETED",
        confidenceScore: input.confidenceScore ?? null,
      },
    });

    const balanceChange = effectiveType === "INCOME" ? numAmount : -numAmount;
    await tx.wallet.update({
      where: { id: input.walletId },
      data: { balance: { increment: balanceChange } },
    });

    return created;
  });

  return { transaction };
}

export async function getPocketUsage(
  householdId: string,
  pocketId?: string
): Promise<{ limitAmount: number; usedAmount: number } | null> {
  if (!pocketId) return null;

  const pocket = await prisma.pocket.findFirst({
    where: { id: pocketId, householdId, deletedAt: null },
  });
  if (!pocket) return null;

  // Auto-rollover periode bulanan agar sisa jatah dihitung pada bulan berjalan
  const period = await rolloverPocketPeriod(pocket);

  const aggregation = await prisma.transaction.aggregate({
    _sum: { amount: true },
    where: {
      pocketId,
      type: "EXPENSE",
      deletedAt: null,
      date: { gte: period.startDate, lte: period.endDate },
    },
  });

  return {
    limitAmount: Number(pocket.limitAmount),
    usedAmount: aggregation._sum.amount ? Number(aggregation._sum.amount) : 0,
  };
}

export async function updateTransactionField(
  transactionId: string,
  householdId: string,
  userId: string,
  field: "amount" | "wallet" | "category" | "pocket" | "description",
  value: string | number
): Promise<{ transaction: unknown; newWalletName?: string }> {
  const existing = await prisma.transaction.findFirst({
    where: { id: transactionId, householdId, deletedAt: null },
  });
  if (!existing) {
    throw new TransactionError("Transaksi tidak ditemukan.");
  }

  if (field === "description") {
    const updated = await prisma.transaction.update({
      where: { id: transactionId },
      data: { description: String(value) },
    });
    return { transaction: updated };
  }

  if (field === "category") {
    const category = await prisma.category.findFirst({
      where: { id: String(value), householdId, deletedAt: null },
    });
    if (!category) throw new TransactionError("Kategori tidak ditemukan.");
    const updated = await prisma.transaction.update({
      where: { id: transactionId },
      data: { categoryId: category.id },
    });
    return { transaction: updated };
  }

  if (field === "pocket") {
    const pocketId = value === "skip" ? null : String(value);
    const pocket = pocketId
      ? await prisma.pocket.findFirst({ where: { id: pocketId, householdId, deletedAt: null } })
      : null;
    if (pocketId && !pocket) throw new TransactionError("Kantong tidak ditemukan.");
    const updated = await prisma.transaction.update({
      where: { id: transactionId },
      data: { pocketId: pocketId ?? null },
    });
    return { transaction: updated };
  }

  if (field === "amount") {
    const newAmount = Number(value);
    if (!newAmount || newAmount <= 0) {
      throw new TransactionError("Nominal harus angka lebih besar dari 0.");
    }
    const wallet = await prisma.wallet.findFirst({
      where: { id: existing.walletId, householdId, deletedAt: null },
    });
    if (!wallet) throw new TransactionError("Wallet tidak ditemukan.");

    if (existing.type === "EXPENSE") {
      const projected =
        Number(wallet.balance) + Number(existing.amount) - newAmount;
      if (projected < 0) {
        throw new TransactionError(`SALDO_INSUFFICIENT: Saldo dompet ${wallet.name} tidak mencukupi.`);
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const oldEffect = existing.type === "INCOME" ? Number(existing.amount) : -Number(existing.amount);
      const newEffect = existing.type === "INCOME" ? newAmount : -newAmount;
      await tx.wallet.update({
        where: { id: existing.walletId },
        data: { balance: { increment: -oldEffect + newEffect } },
      });
      return tx.transaction.update({
        where: { id: transactionId },
        data: { amount: newAmount },
      });
    });
    return { transaction: updated };
  }

  if (field === "wallet") {
    const newWalletId = String(value);
    const newWallet = await prisma.wallet.findFirst({
      where: { id: newWalletId, householdId, deletedAt: null },
    });
    if (!newWallet) throw new TransactionError("Wallet tidak ditemukan.");

    if (existing.type === "EXPENSE") {
      const newWalletProjected = Number(newWallet.balance) - Number(existing.amount);
      if (newWalletProjected < 0) {
        throw new TransactionError(`SALDO_INSUFFICIENT: Saldo dompet ${newWallet.name} tidak mencukupi.`);
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const oldEffect = existing.type === "INCOME" ? Number(existing.amount) : -Number(existing.amount);
      await tx.wallet.update({
        where: { id: existing.walletId },
        data: { balance: { increment: -oldEffect } },
      });
      await tx.wallet.update({
        where: { id: newWalletId },
        data: { balance: { increment: oldEffect } },
      });
      return tx.transaction.update({
        where: { id: transactionId },
        data: { walletId: newWalletId },
      });
    });
    return { transaction: updated, newWalletName: newWallet.name };
  }

  throw new TransactionError("Field tidak didukung.");
}
