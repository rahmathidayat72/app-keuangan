import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHouseholdAccess } from "@/lib/auth";
import { logActivity } from "@/lib/logger";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireHouseholdAccess();
    const { id } = await params;
    const isMember = user.role === "MEMBER";

    const transaction = await prisma.transaction.findFirst({
      where: {
        id,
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
    });

    if (!transaction) {
      return NextResponse.json({ message: "Transaksi tidak ditemukan" }, { status: 404 });
    }

    return NextResponse.json(transaction);
  } catch (err) {
    const message = String(err);
    const status = message.includes("Unauthorized") ? 401 : message.includes("Forbidden") ? 403 : 500;
    return NextResponse.json({ message: status === 500 ? "Gagal mengambil detail transaksi" : message, error: status === 500 ? message : undefined }, { status });
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireHouseholdAccess();
    const { id } = await params;
    const isMember = user.role === "MEMBER";

    const existingTx = await prisma.transaction.findFirst({
      where: {
        id,
        householdId: user.householdId,
        ...(isMember ? { userId: user.id } : {}),
        deletedAt: null,
      },
    });

    if (!existingTx) {
      return NextResponse.json({ message: "Transaksi tidak ditemukan atau tidak memiliki akses" }, { status: 404 });
    }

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
    } = body;

    // Aturan edit 24 jam untuk MEMBER (PRD 6.2)
    if (user.role === "MEMBER") {
      const ageMs = Date.now() - new Date(existingTx.createdAt).getTime();
      const HOUR_24_MS = 24 * 60 * 60 * 1000;
      if (ageMs > HOUR_24_MS) {
        return NextResponse.json(
          { message: "FORBIDDEN_EDIT_WINDOW: Anggota hanya dapat mengedit transaksi dalam waktu 24 jam pertama. Silakan hubungi Admin." },
          { status: 403 }
        );
      }
    }

    const newWalletId = walletId || existingTx.walletId;
    const newType = subType === "REFUND" ? "INCOME" : type || existingTx.type;
    const newAmount = amount !== undefined ? Number(amount) : Number(existingTx.amount);

    // Validasi saldo minus sebelum update
    const targetWallet = await prisma.wallet.findFirst({
      where: { id: newWalletId, householdId: user.householdId, deletedAt: null },
    });
    if (!targetWallet) {
      return NextResponse.json({ message: "Wallet tidak ditemukan" }, { status: 404 });
    }

    if (newType === "EXPENSE") {
      const projectedBalance =
        Number(targetWallet.balance) -
        (existingTx.walletId === newWalletId ? (existingTx.type === "INCOME" ? Number(existingTx.amount) : -Number(existingTx.amount)) : 0) -
        newAmount;
      if (projectedBalance < 0) {
        return NextResponse.json(
          { message: `SALDO_INSUFFICIENT: Saldo dompet ${targetWallet.name} tidak mencukupi untuk transaksi ini.` },
          { status: 400 }
        );
      }
    }

    // Aturan Domain Kategori Lintas Tipe (PRD 6.1): validasi kategori bila diubah
    if (categoryId !== undefined && categoryId !== existingTx.categoryId) {
      const category = await prisma.category.findFirst({
        where: { id: categoryId, householdId: user.householdId, deletedAt: null },
      });
      if (!category) {
        return NextResponse.json({ message: "Kategori tidak ditemukan" }, { status: 404 });
      }
      if (newType !== category.type) {
        return NextResponse.json(
          {
            message: `CATEGORY_TYPE_MISMATCH: Kategori "${category.name}" bertipe ${category.type} tidak cocok untuk transaksi ${newType}.`,
          },
          { status: 400 }
        );
      }
    }

    const updatedTx = await prisma.$transaction(async (tx) => {
      const oldBalanceRevert = existingTx.type === "INCOME" ? -Number(existingTx.amount) : Number(existingTx.amount);
      await tx.wallet.update({
        where: { id: existingTx.walletId },
        data: { balance: { increment: oldBalanceRevert } },
      });

      const newBalanceApply = newType === "INCOME" ? newAmount : -newAmount;
      await tx.wallet.update({
        where: { id: newWalletId },
        data: { balance: { increment: newBalanceApply } },
      });

      return await tx.transaction.update({
        where: { id },
        data: {
          ...(walletId !== undefined && { walletId }),
          ...(categoryId !== undefined && { categoryId }),
          ...(pocketId !== undefined && { pocketId }),
          ...(amount !== undefined && { amount: newAmount }),
          ...(type !== undefined && { type: newType }),
          ...(description !== undefined && { description }),
          ...(date !== undefined && { date: new Date(date) }),
          ...(subType !== undefined && { subType }),
        },
      });
    });

    await logActivity({
      householdId: user.householdId,
      userId: user.id,
      actorName: user.name || user.email,
      action: "UPDATE_TRANSACTION",
      entityType: "TRANSACTION",
      entityId: id,
      description: `${user.name || user.email} memperbarui transaksi${existingTx.description ? ` "${existingTx.description}"` : ` #${existingTx.id.slice(0, 8)}`}${newAmount !== Number(existingTx.amount) ? ` → ${newAmount.toLocaleString("id-ID")}` : ""}`,
      metadata: {
        amount: newAmount,
        walletId: newWalletId,
        categoryId: categoryId ?? existingTx.categoryId,
        pocketId: pocketId ?? existingTx.pocketId ?? null,
        type: newType,
      },
    });

    return NextResponse.json(updatedTx);
  } catch (err) {
    const message = String(err);
    const status = message.includes("Unauthorized") ? 401 : message.includes("Forbidden") ? 403 : 500;
    return NextResponse.json({ message: status === 500 ? "Gagal memperbarui transaksi" : message, error: status === 500 ? message : undefined }, { status });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireHouseholdAccess();
    const { id } = await params;
    const isMember = user.role === "MEMBER";

    const existingTx = await prisma.transaction.findFirst({
      where: {
        id,
        householdId: user.householdId,
        ...(isMember ? { userId: user.id } : {}),
        deletedAt: null,
      },
    });

    if (!existingTx) {
      return NextResponse.json({ message: "Transaksi tidak ditemukan" }, { status: 404 });
    }

    const softDeleted = await prisma.$transaction(async (tx) => {
      const balanceRevert = existingTx.type === "INCOME" ? -Number(existingTx.amount) : Number(existingTx.amount);
      await tx.wallet.update({
        where: { id: existingTx.walletId },
        data: { balance: { increment: balanceRevert } },
      });

      return await tx.transaction.update({
        where: { id },
        data: { deletedAt: new Date() },
      });
    });

    await logActivity({
      householdId: user.householdId,
      userId: user.id,
      actorName: user.name || user.email,
      action: "DELETE_TRANSACTION",
      entityType: "TRANSACTION",
      entityId: id,
      description: `${user.name || user.email} menghapus transaksi ${existingTx.description || ""} (${Number(existingTx.amount).toLocaleString("id-ID")})`,
      metadata: { amount: Number(existingTx.amount), type: existingTx.type },
    });

    return NextResponse.json({
      message: "Transaksi berhasil dihapus (soft delete)",
      transaction: softDeleted,
    });
  } catch (err) {
    const message = String(err);
    const status = message.includes("Unauthorized") ? 401 : message.includes("Forbidden") ? 403 : 500;
    return NextResponse.json({ message: status === 500 ? "Gagal menghapus transaksi" : message, error: status === 500 ? message : undefined }, { status });
  }
}
