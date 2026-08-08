import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHouseholdAccess } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const user = await requireHouseholdAccess();
    const body = await req.json();
    const { goalId, walletId, amount, note } = body;

    if (!goalId || !walletId || !amount) {
      return NextResponse.json({ message: "goalId, walletId, dan amount wajib diisi" }, { status: 400 });
    }
    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0) {
      return NextResponse.json({ message: "Nominal alokasi harus lebih besar dari 0" }, { status: 400 });
    }

    const goal = await prisma.savingsGoal.findFirst({
      where: { id: goalId, householdId: user.householdId, deletedAt: null },
    });
    if (!goal) {
      return NextResponse.json({ message: "Target tabungan tidak ditemukan" }, { status: 404 });
    }

    const wallet = await prisma.wallet.findFirst({
      where: { id: walletId, householdId: user.householdId, deletedAt: null },
    });
    if (!wallet) {
      return NextResponse.json({ message: "Wallet tidak ditemukan" }, { status: 404 });
    }

    if (Number(wallet.balance) < numAmount) {
      return NextResponse.json(
        { message: `SALDO_INSUFFICIENT: Saldo dompet ${wallet.name} tidak mencukupi.` },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      await tx.wallet.update({
        where: { id: walletId },
        data: { balance: { decrement: numAmount } },
      });

      const updatedGoal = await tx.savingsGoal.update({
        where: { id: goalId },
        data: { currentAmount: { increment: numAmount } },
      });

      const contribution = await tx.savingsContribution.create({
        data: {
          goalId,
          walletId,
          amount: numAmount,
          note: note || null,
        },
      });

      return { updatedGoal, contribution };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    const message = String(err);
    const status = message.includes("Unauthorized") ? 401 : message.includes("Forbidden") ? 403 : 500;
    return NextResponse.json({ message: status === 500 ? "Gagal mengalokasikan dana" : message, error: status === 500 ? message : undefined }, { status });
  }
}
