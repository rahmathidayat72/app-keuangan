import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHouseholdAccess } from "@/lib/auth";

export async function GET() {
  try {
    const user = await requireHouseholdAccess();

    const users = await prisma.user.findMany({
      where: { householdId: user.householdId, deletedAt: null },
      select: { id: true, name: true, email: true, role: true },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json(users);
  } catch (err) {
    const message = String(err);
    const status = message.includes("Unauthorized") ? 401 : message.includes("Forbidden") ? 403 : 500;
    return NextResponse.json({ message: status === 500 ? "Gagal mengambil daftar anggota" : message, error: status === 500 ? message : undefined }, { status });
  }
}
