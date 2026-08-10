import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHouseholdAccess, requireRole } from "@/lib/auth";
import { UserRole } from "@prisma/client";
import { logActivity } from "@/lib/logger";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireHouseholdAccess();
    const { id } = await params;

    const pocket = await prisma.pocket.findFirst({
      where: {
        id,
        householdId: user.householdId,
        deletedAt: null,
      },
      include: {
        _count: {
          select: { transactions: { where: { type: "EXPENSE", deletedAt: null } } },
        },
      },
    });

    if (!pocket) {
      return NextResponse.json({ message: "Pocket tidak ditemukan" }, { status: 404 });
    }

    const totalExpenses = await prisma.transaction.aggregate({
      _sum: { amount: true },
      where: {
        pocketId: pocket.id,
        type: "EXPENSE",
        deletedAt: null,
      },
    });

    const usedAmount = totalExpenses._sum.amount ? Number(totalExpenses._sum.amount) : 0;

    return NextResponse.json({ ...pocket, usedAmount });
  } catch (err) {
    const message = String(err);
    const status = message.includes("Unauthorized") ? 401 : message.includes("Forbidden") ? 403 : 500;
    return NextResponse.json({ message: status === 500 ? "Gagal mengambil detail pocket" : message, error: status === 500 ? message : undefined }, { status });
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole(UserRole.ADMIN);
    const { id } = await params;
    const body = await req.json();
    const { name, limitAmount, startDate, endDate, userId } = body;

    const pocket = await prisma.pocket.findFirst({
      where: {
        id,
        householdId: user.householdId,
        deletedAt: null,
      },
    });

    if (!pocket) {
      return NextResponse.json({ message: "Pocket tidak ditemukan" }, { status: 404 });
    }

    const isShared = userId === "ALL" || userId === "" || userId === null || userId === undefined;
    const targetUserId = isShared ? null : userId;

    const updatedPocket = await prisma.pocket.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(limitAmount !== undefined && { limitAmount: Number(limitAmount) }),
        ...(startDate !== undefined && { startDate: new Date(startDate) }),
        ...(endDate !== undefined && { endDate: new Date(endDate) }),
        ...(userId !== undefined && { userId: targetUserId }),
      },
    });

    await logActivity({
      householdId: user.householdId,
      userId: user.id,
      actorName: user.name || user.email,
      action: "UPDATE_POCKET",
      entityType: "POCKET",
      entityId: id,
      description: `${user.name || user.email} memperbarui kantong "${pocket.name}"${limitAmount !== undefined ? ` · limit → ${Number(limitAmount).toLocaleString("id-ID")}` : ""}${userId !== undefined && isShared ? " · menjadi kantong bersama" : ""}`,
      metadata: {
        name: name ?? pocket.name,
        limitAmount: limitAmount !== undefined ? Number(limitAmount) : Number(pocket.limitAmount),
        userId: userId !== undefined ? targetUserId : pocket.userId,
      },
    });

    return NextResponse.json(updatedPocket);
  } catch (err) {
    const message = String(err);
    const status = message.includes("Unauthorized") ? 401 : message.includes("Forbidden") ? 403 : 500;
    return NextResponse.json({ message: status === 500 ? "Gagal memperbarui pocket" : message, error: status === 500 ? message : undefined }, { status });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole(UserRole.ADMIN);
    const { id } = await params;

    const pocket = await prisma.pocket.findFirst({
      where: {
        id,
        householdId: user.householdId,
        deletedAt: null,
      },
    });

    if (!pocket) {
      return NextResponse.json({ message: "Pocket tidak ditemukan" }, { status: 404 });
    }

    const softDeleted = await prisma.pocket.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    await logActivity({
      householdId: user.householdId,
      userId: user.id,
      actorName: user.name || user.email,
      action: "DELETE_POCKET",
      entityType: "POCKET",
      entityId: id,
      description: `${user.name || user.email} menghapus kantong "${pocket.name}" (soft delete)`,
      metadata: { name: pocket.name, limitAmount: Number(pocket.limitAmount) },
    });

    return NextResponse.json({ message: "Pocket berhasil dihapus (soft delete)", pocket: softDeleted });
  } catch (err) {
    const message = String(err);
    const status = message.includes("Unauthorized") ? 401 : message.includes("Forbidden") ? 403 : 500;
    return NextResponse.json({ message: status === 500 ? "Gagal menghapus pocket" : message, error: status === 500 ? message : undefined }, { status });
  }
}
