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

    const wallet = await prisma.wallet.findFirst({
      where: {
        id,
        householdId: user.householdId,
        deletedAt: null,
      },
    });

    if (!wallet) {
      return NextResponse.json({ message: "Wallet tidak ditemukan" }, { status: 404 });
    }

    return NextResponse.json(wallet);
  } catch (err) {
    const message = String(err);
    const status = message.includes("Unauthorized") ? 401 : message.includes("Forbidden") ? 403 : 500;
    return NextResponse.json({ message: status === 500 ? "Gagal mengambil detail wallet" : message, error: status === 500 ? message : undefined }, { status });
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
    const { name, balance } = body;

    const wallet = await prisma.wallet.findFirst({
      where: {
        id,
        householdId: user.householdId,
        deletedAt: null,
      },
    });

    if (!wallet) {
      return NextResponse.json({ message: "Wallet tidak ditemukan" }, { status: 404 });
    }

    const updatedWallet = await prisma.wallet.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(balance !== undefined && { balance: Number(balance) }),
      },
    });

    await logActivity({
      householdId: user.householdId,
      userId: user.id,
      actorName: user.name || user.email,
      action: "UPDATE_WALLET",
      entityType: "WALLET",
      entityId: id,
      description: `${user.name || user.email} memperbarui rekening "${wallet.name}"${name !== undefined && name !== wallet.name ? ` menjadi "${name}"` : ""}${balance !== undefined ? ` · saldo → ${Number(balance).toLocaleString("id-ID")}` : ""}`,
      metadata: { name: name ?? wallet.name, balance: balance !== undefined ? Number(balance) : Number(wallet.balance) },
    });

    return NextResponse.json(updatedWallet);
  } catch (err) {
    const message = String(err);
    const status = message.includes("Unauthorized") ? 401 : message.includes("Forbidden") ? 403 : 500;
    return NextResponse.json({ message: status === 500 ? "Gagal memperbarui wallet" : message, error: status === 500 ? message : undefined }, { status });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole(UserRole.ADMIN);
    const { id } = await params;

    const wallet = await prisma.wallet.findFirst({
      where: {
        id,
        householdId: user.householdId,
        deletedAt: null,
      },
    });

    if (!wallet) {
      return NextResponse.json({ message: "Wallet tidak ditemukan" }, { status: 404 });
    }

    const softDeleted = await prisma.wallet.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    await logActivity({
      householdId: user.householdId,
      userId: user.id,
      actorName: user.name || user.email,
      action: "DELETE_WALLET",
      entityType: "WALLET",
      entityId: id,
      description: `${user.name || user.email} menghapus rekening "${wallet.name}" (soft delete)`,
      metadata: { name: wallet.name, balance: Number(wallet.balance) },
    });

    return NextResponse.json({ message: "Wallet berhasil dihapus (soft delete)", wallet: softDeleted });
  } catch (err) {
    const message = String(err);
    const status = message.includes("Unauthorized") ? 401 : message.includes("Forbidden") ? 403 : 500;
    return NextResponse.json({ message: status === 500 ? "Gagal menghapus wallet" : message, error: status === 500 ? message : undefined }, { status });
  }
}
