import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireRole } from "@/lib/auth";
import { UserRole } from "@prisma/client";

export async function GET() {
  try {
    const user = await requireAuth();

    const household = await prisma.household.findFirst({
      where: {
        id: user.householdId,
        deletedAt: null,
      },
    });

    if (!household) {
      return NextResponse.json({ message: "Household tidak ditemukan" }, { status: 404 });
    }

    return NextResponse.json(household);
  } catch (err) {
    const message = String(err);
    const status = message.includes("Unauthorized") ? 401 : message.includes("Forbidden") ? 403 : 500;
    return NextResponse.json({ message: status === 500 ? "Gagal mengambil data household" : message, error: status === 500 ? message : undefined }, { status });
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireRole(UserRole.ADMIN);
    const body = await req.json();
    const { name, currency, groupChatId } = body;

    const updatedHousehold = await prisma.household.update({
      where: { id: user.householdId },
      data: {
        ...(name !== undefined && { name }),
        ...(currency !== undefined && { currency }),
        ...(groupChatId !== undefined && { groupChatId }),
      },
    });

    return NextResponse.json(updatedHousehold);
  } catch (err) {
    const message = String(err);
    const status = message.includes("Unauthorized") ? 401 : message.includes("Forbidden") ? 403 : 500;
    return NextResponse.json({ message: status === 500 ? "Gagal memperbarui household" : message, error: status === 500 ? message : undefined }, { status });
  }
}
