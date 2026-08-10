import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHouseholdAccess, requireRole } from "@/lib/auth";
import { UserRole } from "@prisma/client";
import { logActivity } from "@/lib/logger";
import { rolloverPocketPeriod } from "@/lib/pockets/rollover";

export async function GET(req: Request) {
  try {
    const user = await requireHouseholdAccess();

    const { searchParams } = new URL(req.url);
    const monthParam = Number(searchParams.get("month"));
    const yearParam = Number(searchParams.get("year"));

    // Resolve periode target: bulan/tahun spesifik (jika valid) atau bulan berjalan (rollover)
    const includeMonth = Number.isInteger(monthParam) && monthParam >= 1 && monthParam <= 12;
    const includeYear = Number.isInteger(yearParam) && yearParam >= 2000 && yearParam <= 2100;

    const explicitStartDate = includeMonth && includeYear
      ? new Date(yearParam, monthParam - 1, 1)
      : null;
    const explicitEndDate = explicitStartDate
      ? new Date(explicitStartDate.getFullYear(), explicitStartDate.getMonth() + 1, 0, 23, 59, 59, 999)
      : null;

    const pockets = await prisma.pocket.findMany({
      where: {
        householdId: user.householdId,
        deletedAt: null,
      },
      include: {
        user: {
          select: { id: true, name: true, email: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const periodLabel = explicitStartDate
      ? explicitStartDate.toLocaleDateString("id-ID", { month: "long", year: "numeric" })
      : new Date().toLocaleDateString("id-ID", { month: "long", year: "numeric" });

    const pocketsWithComputed = await Promise.all(
      pockets.map(async (pocket) => {
        // Auto-rollover periode bulanan: usedAmount ter-reset tiap tanggal 1
        // (hanya berlaku jika tidak memakai filter bulan/tahun spesifik)
        const period = explicitStartDate && explicitEndDate
          ? { startDate: explicitStartDate, endDate: explicitEndDate }
          : await rolloverPocketPeriod(pocket);

        const aggregation = await prisma.transaction.aggregate({
          _sum: {
            amount: true,
          },
          where: {
            pocketId: pocket.id,
            type: "EXPENSE",
            deletedAt: null,
            date: {
              gte: period.startDate,
              lte: period.endDate,
            },
          },
        });

        const usedAmount = aggregation._sum.amount ? Number(aggregation._sum.amount) : 0;

        return {
          ...pocket,
          startDate: period.startDate,
          endDate: period.endDate,
          usedAmount,
        };
      })
    );

    return NextResponse.json({ pockets: pocketsWithComputed, periodLabel, month: explicitStartDate ? explicitStartDate.getMonth() + 1 : new Date().getMonth() + 1, year: explicitStartDate ? explicitStartDate.getFullYear() : new Date().getFullYear() });
  } catch (err) {
    const message = String(err);
    const status = message.includes("Unauthorized") ? 401 : message.includes("Forbidden") ? 403 : 500;
    return NextResponse.json({ message: status === 500 ? "Gagal mengambil data pocket" : message, error: status === 500 ? message : undefined }, { status });
  }
}

export async function POST(req: Request) {
  try {
    // PRD 6.2: hanya ADMIN yang boleh membuat kantong (limit anggaran)
    const user = await requireRole(UserRole.ADMIN);
    const body = await req.json();
    const { name, limitAmount, startDate, endDate, userId } = body;

    if (!name || typeof name !== "string") {
      return NextResponse.json({ message: "Nama pocket wajib diisi" }, { status: 400 });
    }

    if (!limitAmount || Number(limitAmount) <= 0) {
      return NextResponse.json({ message: "Limit amount wajib diisi dan harus lebih besar dari 0" }, { status: 400 });
    }

    const isShared = userId === "ALL" || userId === "" || userId === null || userId === undefined;
    const targetUserId = isShared ? null : userId;

    const pocket = await prisma.pocket.create({
      data: {
        name,
        limitAmount: Number(limitAmount),
        startDate: startDate ? new Date(startDate) : new Date(new Date().getFullYear(), new Date().getMonth(), 1),
        endDate: endDate ? new Date(endDate) : new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0),
        householdId: user.householdId,
        userId: targetUserId,
      },
    });

    await logActivity({
      householdId: user.householdId,
      userId: user.id,
      actorName: user.name || user.email,
      action: "CREATE_POCKET",
      entityType: "POCKET",
      entityId: pocket.id,
      description: `${user.name || user.email} menambah kantong "${name}" dengan limit ${Number(limitAmount).toLocaleString("id-ID")}${isShared ? " (seluruh anggota keluarga)" : ""}`,
      metadata: { name, limitAmount: Number(limitAmount), userId: targetUserId },
    });

    return NextResponse.json({ ...pocket, usedAmount: 0 }, { status: 201 });
  } catch (err) {
    const message = String(err);
    const status = message.includes("Unauthorized") ? 401 : message.includes("Forbidden") ? 403 : 500;
    return NextResponse.json({ message: status === 500 ? "Gagal membuat pocket" : message, error: status === 500 ? message : undefined }, { status });
  }
}
