import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { UserRole } from "@prisma/client";
import { logActivity } from "@/lib/logger";

type RestoreTarget = "wallet" | "category" | "pocket" | "user" | "transaction";

interface RestoreBody {
  type: RestoreTarget;
  id: string;
}

export async function POST(req: Request) {
  try {
    const admin = await requireRole(UserRole.ADMIN);
    const body = (await req.json()) as RestoreBody;

    if (!body?.type || !body?.id) {
      return NextResponse.json({ message: "type (wallet|category|pocket|user|transaction) dan id wajib diisi" }, { status: 400 });
    }

    const { type, id } = body;
    const householdId = admin.householdId;

    const softDeletedRecord = await getSoftDeleted(type, id, householdId);
    if (!softDeletedRecord) {
      return NextResponse.json({ message: "Data terhapus tidak ditemukan" }, { status: 404 });
    }

    // Resolusi bentrok: cek nama yang sama sudah aktif di household
    const conflict = await findConflict(type, softDeletedRecord.name, householdId);
    if (conflict) {
      return NextResponse.json(
        {
          message: `RESTORE_CONFLICT: Sudah ada ${type} bernama "${softDeletedRecord.name}". Ubah nama terlebih dahulu atau hapus data yang ada.`,
          conflict,
        },
        { status: 409 }
      );
    }

    const restored = await restoreRecord(type, id);

    await logActivity({
      householdId: admin.householdId,
      userId: admin.id,
      actorName: admin.name || admin.email,
      action: "RESTORE",
      entityType: type.toUpperCase(),
      entityId: id,
      description: `${admin.name || admin.email} memulihkan ${type} ${softDeletedRecord.name ? `"${softDeletedRecord.name}"` : `#${id.slice(0, 8)}`} dari trash`,
      metadata: { restoredId: id },
    });

    return NextResponse.json({ message: `${type} berhasil dipulihkan`, data: restored });
  } catch (err) {
    const message = String(err);
    const status = message.includes("Unauthorized") ? 401 : message.includes("Forbidden") ? 403 : 500;
    return NextResponse.json({ message: status === 500 ? "Gagal memulihkan data" : message, error: status === 500 ? message : undefined }, { status });
  }
}

async function getSoftDeleted(
  type: RestoreTarget,
  id: string,
  householdId: string
): Promise<{ name?: string | null; id: string } | null> {
  switch (type) {
    case "wallet":
      return prisma.wallet.findFirst({ where: { id, householdId, deletedAt: { not: null } }, select: { id: true, name: true } });
    case "category":
      return prisma.category.findFirst({ where: { id, householdId, deletedAt: { not: null } }, select: { id: true, name: true } });
    case "pocket":
      return prisma.pocket.findFirst({ where: { id, householdId, deletedAt: { not: null } }, select: { id: true, name: true } });
    case "user":
      return prisma.user.findFirst({ where: { id, householdId, deletedAt: { not: null } }, select: { id: true, name: true } });
    case "transaction":
      return prisma.transaction.findFirst({ where: { id, householdId, deletedAt: { not: null } }, select: { id: true } });
    default:
      return null;
  }
}

async function findConflict(
  type: RestoreTarget,
  name: string | null | undefined,
  householdId: string
): Promise<{ id: string } | null> {
  if (!name) return null;
  switch (type) {
    case "wallet":
      return prisma.wallet.findFirst({ where: { householdId, name, deletedAt: null }, select: { id: true } });
    case "category":
      return prisma.category.findFirst({ where: { householdId, name, deletedAt: null }, select: { id: true } });
    case "pocket":
      return prisma.pocket.findFirst({ where: { householdId, name, deletedAt: null }, select: { id: true } });
    case "user":
      return prisma.user.findFirst({ where: { householdId, name, deletedAt: null }, select: { id: true } });
    default:
      return null;
  }
}

async function restoreRecord(type: RestoreTarget, id: string) {
  const data = { deletedAt: null };
  switch (type) {
    case "wallet":
      return prisma.wallet.update({ where: { id }, data });
    case "category":
      return prisma.category.update({ where: { id }, data });
    case "pocket":
      return prisma.pocket.update({ where: { id }, data });
    case "user":
      return prisma.user.update({ where: { id }, data });
    case "transaction":
      return prisma.transaction.update({ where: { id }, data });
    default:
      throw new Error("Tipe restore tidak dikenal");
  }
}
