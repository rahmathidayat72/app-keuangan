import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { UserRole } from "@prisma/client";

export async function GET() {
  try {
    const admin = await requireRole(UserRole.ADMIN);

    const transactions = await prisma.transaction.findMany({
      where: {
        householdId: admin.householdId,
        deletedAt: { not: null },
      },
      include: {
        user: { select: { id: true, name: true } },
        wallet: { select: { id: true, name: true } },
        category: { select: { id: true, name: true, type: true } },
        pocket: { select: { id: true, name: true } },
      },
      orderBy: { deletedAt: "desc" },
    });

    const wallets = await prisma.wallet.findMany({
      where: { householdId: admin.householdId, deletedAt: { not: null } },
      select: { id: true, name: true, deletedAt: true },
    });
    const categories = await prisma.category.findMany({
      where: { householdId: admin.householdId, deletedAt: { not: null } },
      select: { id: true, name: true, deletedAt: true },
    });
    const pockets = await prisma.pocket.findMany({
      where: { householdId: admin.householdId, deletedAt: { not: null } },
      select: { id: true, name: true, deletedAt: true },
    });

    return NextResponse.json({
      transactions,
      wallets,
      categories,
      pockets,
    });
  } catch (err) {
    const message = String(err);
    const status = message.includes("Unauthorized") ? 401 : message.includes("Forbidden") ? 403 : 500;
    return NextResponse.json({ message: status === 500 ? "Gagal mengambil data trash" : message, error: status === 500 ? message : undefined }, { status });
  }
}
