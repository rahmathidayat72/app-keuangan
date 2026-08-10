import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHouseholdAccess, requireRole } from "@/lib/auth";
import { UserRole } from "@prisma/client";
import { logActivity } from "@/lib/logger";

export async function GET() {
  try {
    const user = await requireHouseholdAccess();
    const wallets = await prisma.wallet.findMany({
      where: {
        householdId: user.householdId,
        deletedAt: null,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(wallets);
  } catch (err) {
    const message = String(err);
    const status = message.includes("Unauthorized") ? 401 : message.includes("Forbidden") ? 403 : 500;
    return NextResponse.json({ message: status === 500 ? "Gagal mengambil data wallet" : message, error: status === 500 ? message : undefined }, { status });
  }
}

export async function POST(req: Request) {
  try {
    // PRD 6.2: hanya ADMIN (Kepala Keluarga) yang boleh membuat/mengelola wallet
    const user = await requireRole(UserRole.ADMIN);
    const body = await req.json();
    const { name, balance } = body;

    if (!name || typeof name !== "string") {
      return NextResponse.json({ message: "Nama wallet wajib diisi" }, { status: 400 });
    }

    const wallet = await prisma.wallet.create({
      data: {
        name,
        balance: balance ? Number(balance) : 0,
        householdId: user.householdId,
      },
    });

    await logActivity({
      householdId: user.householdId,
      userId: user.id,
      actorName: user.name || user.email,
      action: "CREATE_WALLET",
      entityType: "WALLET",
      entityId: wallet.id,
      description: `${user.name || user.email} menambah rekening "${name}" dengan saldo awal ${Number(balance || 0).toLocaleString("id-ID")}`,
      metadata: { name, balance: Number(balance || 0) },
    });

    return NextResponse.json(wallet, { status: 201 });
  } catch (err) {
    const message = String(err);
    const status = message.includes("Unauthorized") ? 401 : message.includes("Forbidden") ? 403 : 500;
    return NextResponse.json({ message: status === 500 ? "Gagal membuat wallet" : message, error: status === 500 ? message : undefined }, { status });
  }
}
