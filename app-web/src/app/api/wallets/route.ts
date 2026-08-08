import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHouseholdAccess } from "@/lib/auth";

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
    const user = await requireHouseholdAccess();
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

    return NextResponse.json(wallet, { status: 201 });
  } catch (err) {
    const message = String(err);
    const status = message.includes("Unauthorized") ? 401 : message.includes("Forbidden") ? 403 : 500;
    return NextResponse.json({ message: status === 500 ? "Gagal membuat wallet" : message, error: status === 500 ? message : undefined }, { status });
  }
}
