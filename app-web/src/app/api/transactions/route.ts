import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHouseholdAccess } from "@/lib/auth";
import { logActivity } from "@/lib/logger";

export async function GET() {
  try {
    const user = await requireHouseholdAccess();
    const isMember = user.role === "MEMBER";

    const transactions = await prisma.transaction.findMany({
      where: {
        householdId: user.householdId,
        ...(isMember ? { userId: user.id } : {}),
        deletedAt: null,
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        wallet: { select: { id: true, name: true } },
        category: { select: { id: true, name: true, type: true } },
        pocket: { select: { id: true, name: true } },
      },
      orderBy: { date: "desc" },
    });

    return NextResponse.json(transactions);
  } catch (err) {
    const message = String(err);
    const status = message.includes("Unauthorized") ? 401 : message.includes("Forbidden") ? 403 : 500;
    return NextResponse.json({ message: status === 500 ? "Gagal mengambil data transaksi" : message, error: status === 500 ? message : undefined }, { status });
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireHouseholdAccess();
    const body = await req.json();
    const {
      walletId,
      categoryId,
      pocketId,
      amount,
      type,
      description,
      date,
      subType,
      source,
    } = body;

    if (!walletId || !categoryId || !amount || !type) {
      return NextResponse.json(
        { message: "walletId, categoryId, amount, dan type wajib diisi" },
        { status: 400 }
      );
    }

    const wallet = await prisma.wallet.findFirst({
      where: { id: walletId, householdId: user.householdId, deletedAt: null },
    });

    if (!wallet) {
      return NextResponse.json({ message: "Wallet tidak ditemukan" }, { status: 404 });
    }

    const category = await prisma.category.findFirst({
      where: { id: categoryId, householdId: user.householdId, deletedAt: null },
    });

    if (!category) {
      return NextResponse.json({ message: "Kategori tidak ditemukan" }, { status: 404 });
    }

    const numAmount = Number(amount);

    const effectiveType =
      subType === "REFUND" ? "INCOME" : type;

    // Aturan Domain Kategori Lintas Tipe (PRD 6.1): tipe kategori harus sesuai tipe efektif transaksi
    if (effectiveType !== category.type) {
      return NextResponse.json(
        {
          message: `CATEGORY_TYPE_MISMATCH: Kategori "${category.name}" bertipe ${category.type} tidak cocok untuk transaksi ${effectiveType}. Gunakan kategori yang sesuai, atau buat transaksi ${category.type} dengan kategori ini.`,
        },
        { status: 400 }
      );
    }

    if (effectiveType === "EXPENSE" && Number(wallet.balance) < numAmount) {
      return NextResponse.json(
        { message: `SALDO_INSUFFICIENT: Saldo dompet ${wallet.name} tidak mencukupi untuk transaksi ini.` },
        { status: 400 }
      );
    }

    const transaction = await prisma.$transaction(async (tx) => {
      const createdTx = await tx.transaction.create({
        data: {
          householdId: user.householdId,
          userId: user.id,
          walletId,
          categoryId,
          pocketId: pocketId || null,
          amount: numAmount,
          type: effectiveType,
          description: description || null,
          date: date ? new Date(date) : new Date(),
          subType: subType || null,
          source: source || "WEB_APP",
        },
      });

      const balanceChange = effectiveType === "INCOME" ? numAmount : -numAmount;
      await tx.wallet.update({
        where: { id: walletId },
        data: {
          balance: {
            increment: balanceChange,
          },
        },
      });

      return createdTx;
    });

    await logActivity({
      householdId: user.householdId,
      userId: user.id,
      actorName: user.name || user.email,
      action: effectiveType === "INCOME" ? "CREATE_INCOME" : "CREATE_EXPENSE",
      entityType: "TRANSACTION",
      entityId: transaction.id,
      description: `${user.name || user.email} mencatat ${effectiveType === "INCOME" ? "pemasukan" : "pengeluaran"} ${numAmount.toLocaleString("id-ID")} (${category.name}) via ${wallet.name}`,
      metadata: {
        type: effectiveType,
        amount: numAmount,
        walletId,
        categoryId,
        pocketId: pocketId || null,
        subType: subType || null,
      },
    });

    return NextResponse.json(transaction, { status: 201 });
  } catch (err) {
    const message = String(err);
    const status = message.includes("Unauthorized") ? 401 : message.includes("Forbidden") ? 403 : 500;
    return NextResponse.json({ message: status === 500 ? "Gagal membuat transaksi" : message, error: status === 500 ? message : undefined }, { status });
  }
}
