import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHouseholdAccess } from "@/lib/auth";
import { logActivity } from "@/lib/logger";
import { ensureDefaultCategories } from "@/lib/categories/seed";

export async function GET() {
  try {
    const user = await requireHouseholdAccess();

    // Backfill: jika keluarga belum punya kategori, isi kategori default otomatis
    await ensureDefaultCategories(user.householdId);

    const categories = await prisma.category.findMany({
      where: {
        householdId: user.householdId,
        deletedAt: null,
      },
      orderBy: { name: "asc" },
    });

    return NextResponse.json(categories);
  } catch (err) {
    const message = String(err);
    const status = message.includes("Unauthorized") ? 401 : message.includes("Forbidden") ? 403 : 500;
    return NextResponse.json({ message: status === 500 ? "Gagal mengambil data kategori" : message, error: status === 500 ? message : undefined }, { status });
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireHouseholdAccess();
    const body = await req.json();
    const { name, type } = body;

    if (!name || typeof name !== "string") {
      return NextResponse.json({ message: "Nama kategori wajib diisi" }, { status: 400 });
    }

    if (!type || (type !== "INCOME" && type !== "EXPENSE")) {
      return NextResponse.json({ message: "Tipe kategori harus INCOME atau EXPENSE" }, { status: 400 });
    }

    const category = await prisma.category.create({
      data: {
        name,
        type,
        householdId: user.householdId,
      },
    });

    await logActivity({
      householdId: user.householdId,
      userId: user.id,
      actorName: user.name || user.email,
      action: "CREATE_CATEGORY",
      entityType: "CATEGORY",
      entityId: category.id,
      description: `${user.name || user.email} menambah kategori "${name}" (${type})`,
      metadata: { name, type },
    });

    return NextResponse.json(category, { status: 201 });
  } catch (err) {
    const message = String(err);
    const status = message.includes("Unauthorized") ? 401 : message.includes("Forbidden") ? 403 : 500;
    return NextResponse.json({ message: status === 500 ? "Gagal membuat kategori" : message, error: status === 500 ? message : undefined }, { status });
  }
}
