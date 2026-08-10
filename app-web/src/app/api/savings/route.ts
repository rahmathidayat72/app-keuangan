import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHouseholdAccess } from "@/lib/auth";
import { logActivity } from "@/lib/logger";

export async function GET() {
  try {
    const user = await requireHouseholdAccess();

    const goals = await prisma.savingsGoal.findMany({
      where: { householdId: user.householdId, deletedAt: null },
      include: {
        user: { select: { id: true, name: true } },
        contributions: {
          orderBy: { createdAt: "desc" },
          take: 20,
          include: { wallet: { select: { name: true } } },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(goals);
  } catch (err) {
    const message = String(err);
    const status = message.includes("Unauthorized") ? 401 : message.includes("Forbidden") ? 403 : 500;
    return NextResponse.json({ message: status === 500 ? "Gagal mengambil data tabungan" : message, error: status === 500 ? message : undefined }, { status });
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireHouseholdAccess();
    const body = await req.json();
    const { name, targetAmount, targetDate, userId } = body;

    if (!name || typeof name !== "string") {
      return NextResponse.json({ message: "Nama target wajib diisi" }, { status: 400 });
    }
    const numTarget = Number(targetAmount);
    if (!numTarget || numTarget <= 0) {
      return NextResponse.json({ message: "Target nominal harus lebih besar dari 0" }, { status: 400 });
    }

    const goal = await prisma.savingsGoal.create({
      data: {
        name,
        targetAmount: numTarget,
        targetDate: targetDate ? new Date(targetDate) : null,
        householdId: user.householdId,
        userId: userId || user.id,
      },
    });

    await logActivity({
      householdId: user.householdId,
      userId: user.id,
      actorName: user.name || user.email,
      action: "CREATE_SAVINGS_GOAL",
      entityType: "SAVINGS_GOAL",
      entityId: goal.id,
      description: `${user.name || user.email} menambah target tabungan "${name}" sebesar ${numTarget.toLocaleString("id-ID")}`,
      metadata: { name, targetAmount: numTarget },
    });

    return NextResponse.json(goal, { status: 201 });
  } catch (err) {
    const message = String(err);
    const status = message.includes("Unauthorized") ? 401 : message.includes("Forbidden") ? 403 : 500;
    return NextResponse.json({ message: status === 500 ? "Gagal membuat target tabungan" : message, error: status === 500 ? message : undefined }, { status });
  }
}
