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

    const category = await prisma.category.findFirst({
      where: {
        id,
        householdId: user.householdId,
        deletedAt: null,
      },
    });

    if (!category) {
      return NextResponse.json({ message: "Kategori tidak ditemukan" }, { status: 404 });
    }

    return NextResponse.json(category);
  } catch (err) {
    const message = String(err);
    const status = message.includes("Unauthorized") ? 401 : message.includes("Forbidden") ? 403 : 500;
    return NextResponse.json({ message: status === 500 ? "Gagal mengambil detail kategori" : message, error: status === 500 ? message : undefined }, { status });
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
    const { name, type } = body;

    const category = await prisma.category.findFirst({
      where: {
        id,
        householdId: user.householdId,
        deletedAt: null,
      },
    });

    if (!category) {
      return NextResponse.json({ message: "Kategori tidak ditemukan" }, { status: 404 });
    }

    const updatedCategory = await prisma.category.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(type !== undefined && { type }),
      },
    });

    await logActivity({
      householdId: user.householdId,
      userId: user.id,
      actorName: user.name || user.email,
      action: "UPDATE_CATEGORY",
      entityType: "CATEGORY",
      entityId: id,
      description: `${user.name || user.email} memperbarui kategori "${category.name}"${name !== undefined && name !== category.name ? ` menjadi "${name}"` : ""}${type !== undefined ? ` · tipe ${type}` : ""}`,
      metadata: { name: name ?? category.name, type: type ?? category.type },
    });

    return NextResponse.json(updatedCategory);
  } catch (err) {
    const message = String(err);
    const status = message.includes("Unauthorized") ? 401 : message.includes("Forbidden") ? 403 : 500;
    return NextResponse.json({ message: status === 500 ? "Gagal memperbarui kategori" : message, error: status === 500 ? message : undefined }, { status });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole(UserRole.ADMIN);
    const { id } = await params;

    const category = await prisma.category.findFirst({
      where: {
        id,
        householdId: user.householdId,
        deletedAt: null,
      },
    });

    if (!category) {
      return NextResponse.json({ message: "Kategori tidak ditemukan" }, { status: 404 });
    }

    const softDeleted = await prisma.category.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    await logActivity({
      householdId: user.householdId,
      userId: user.id,
      actorName: user.name || user.email,
      action: "DELETE_CATEGORY",
      entityType: "CATEGORY",
      entityId: id,
      description: `${user.name || user.email} menghapus kategori "${category.name}" (soft delete)`,
      metadata: { name: category.name, type: category.type },
    });

    return NextResponse.json({ message: "Kategori berhasil dihapus (soft delete)", category: softDeleted });
  } catch (err) {
    const message = String(err);
    const status = message.includes("Unauthorized") ? 401 : message.includes("Forbidden") ? 403 : 500;
    return NextResponse.json({ message: status === 500 ? "Gagal menghapus kategori" : message, error: status === 500 ? message : undefined }, { status });
  }
}
