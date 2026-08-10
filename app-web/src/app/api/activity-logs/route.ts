import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { Prisma, UserRole } from "@prisma/client";

export async function GET(req: Request) {
  try {
    const user = await requireAuth();
    const isAdmin = user.role === UserRole.ADMIN || user.role === UserRole.SUPER_ADMIN;

    if (!isAdmin) {
      return NextResponse.json({ message: "Forbidden: Hanya Admin dan Super Admin yang dapat melihat log aktivitas." }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const page = Math.max(1, Number(searchParams.get("page")) || 1);
    const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit")) || 20));
    const entityType = searchParams.get("entityType") || undefined;
    const householdIdFilter = searchParams.get("householdId") || undefined;
    const from = searchParams.get("from") ? new Date(searchParams.get("from") as string) : undefined;
    const to = searchParams.get("to") ? new Date(searchParams.get("to") as string) : undefined;

    const isSuperAdmin = user.role === UserRole.SUPER_ADMIN;

    const where: Prisma.ActivityLogWhereInput = {
      ...(isSuperAdmin
        ? householdIdFilter
          ? { householdId: householdIdFilter }
          : {}
        : { householdId: user.householdId }),
      ...(entityType ? { entityType } : {}),
      ...(from || to
        ? {
            createdAt: {
              ...(from ? { gte: from } : {}),
              ...(to ? { lte: to } : {}),
            },
          }
        : {}),
    };

    const [total, logs, households] = await Promise.all([
      prisma.activityLog.count({ where }),
      prisma.activityLog.findMany({
        where,
        include: {
          user: { select: { id: true, name: true, email: true, role: true } },
          household: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      isSuperAdmin
        ? prisma.household.findMany({
            where: { deletedAt: null },
            select: { id: true, name: true },
            orderBy: { name: "asc" },
          })
        : Promise.resolve([]),
    ]);

    return NextResponse.json({
      logs,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      households,
    });
  } catch (err) {
    const message = String(err);
    const status = message.includes("Unauthorized") ? 401 : message.includes("Forbidden") ? 403 : 500;
    return NextResponse.json(
      { message: status === 500 ? "Gagal mengambil log aktivitas" : message, error: status === 500 ? message : undefined },
      { status }
    );
  }
}