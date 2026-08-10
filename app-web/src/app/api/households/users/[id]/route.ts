import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { UserRole } from "@prisma/client";
import { logActivity } from "@/lib/logger";

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireRole(UserRole.ADMIN);
    const { id } = await params;

    if (id === admin.id) {
      return NextResponse.json(
        { message: "ADMIN_SELF_REMOVE: Admin tidak dapat menghapus akun sendiri dari Household." },
        { status: 400 }
      );
    }

    const targetUser = await prisma.user.findFirst({
      where: {
        id,
        householdId: admin.householdId,
        deletedAt: null,
      },
    });

    if (!targetUser) {
      return NextResponse.json({ message: "User tidak ditemukan di household ini" }, { status: 404 });
    }

    // Soft delete user; transaksi & pocket miliknya tetap ada untuk audit trail (PRD 6.1)
    const updated = await prisma.user.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    await logActivity({
      householdId: admin.householdId,
      userId: admin.id,
      actorName: admin.name || admin.email,
      action: "REMOVE_USER",
      entityType: "USER",
      entityId: id,
      description: `${admin.name || admin.email} mengeluarkan ${targetUser.name || targetUser.email} dari keluarga (soft delete)`,
      metadata: { removedUserName: targetUser.name, removedUserEmail: targetUser.email },
    });

    return NextResponse.json({
      message: "User berhasil dikeluarkan dari household (soft delete). Riwayat transaksi tetap tersimpan.",
      user: { id: updated.id, name: updated.name, role: updated.role },
    });
  } catch (err) {
    const message = String(err);
    const status = message.includes("Unauthorized") ? 401 : message.includes("Forbidden") ? 403 : 500;
    return NextResponse.json({ message: status === 500 ? "Gagal menghapus user" : message, error: status === 500 ? message : undefined }, { status });
  }
}
