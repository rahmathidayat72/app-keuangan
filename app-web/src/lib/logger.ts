// app-web/src/lib/logger.ts
import { prisma } from "./prisma";

export interface ActivityMeta {
  [key: string]: string | number | boolean | null;
}

interface LogActivityInput {
  householdId?: string | null;
  userId?: string | null;
  actorName?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  description: string;
  metadata?: ActivityMeta;
}

/**
 * Mencatat aktivitas ke tabel activity_logs.
 * Dibungkus try/catch: kegagalan logging tidak boleh menggagalkan operasi utama.
 */
export async function logActivity(input: LogActivityInput): Promise<void> {
  try {
    await prisma.activityLog.create({
      data: {
        householdId: input.householdId ?? null,
        userId: input.userId ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        description: input.description,
        metadata: input.metadata ?? undefined,
      },
    });
  } catch (err) {
    console.error("[activity-log] gagal mencatat aktivitas:", err);
  }
}