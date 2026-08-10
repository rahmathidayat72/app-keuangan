// app-web/src/lib/categories/seed.ts
import { prisma } from "../prisma";
import { DEFAULT_CATEGORIES } from "./defaultCategories";

/**
 * Memastikan setiap household memiliki kategori default.
 * Idempoten: tidak membuat apa pun jika sudah ada minimal 1 kategori aktif.
 */
export async function ensureDefaultCategories(householdId: string): Promise<number> {
  if (!householdId) return 0;

  const existingCount = await prisma.category.count({
    where: { householdId, deletedAt: null },
  });

  if (existingCount > 0) return 0;

  await prisma.category.createMany({
    data: DEFAULT_CATEGORIES.map((c) => ({
      name: c.name,
      type: c.type,
      householdId,
    })),
  });

  return DEFAULT_CATEGORIES.length;
}