// app-web/src/lib/pockets/rollover.ts
import { prisma } from "../prisma";

export interface BudgetPeriod {
  startDate: Date;
  endDate: Date;
}

/**
 * Periode budgeting bulan berjalan (1 s.d. akhir bulan, termasuk akhir hari).
 */
export function getCurrentPeriod(now: Date = new Date()): BudgetPeriod {
  return {
    startDate: new Date(now.getFullYear(), now.getMonth(), 1),
    endDate: new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999),
  };
}

interface PocketLike {
  id: string;
  startDate: Date;
  endDate: Date;
}

/**
 * Auto-rollover periodikal kantong: jika periode kantong sudah berakhir
 * (endDate < awal bulan berjalan), perbarui startDate/endDate ke bulan
 * berjalan sehingga penggunaan kantong (usedAmount) otomatis ter-reset
 * setiap tanggal 1 tanpa cron job.
 */
export async function rolloverPocketPeriod(pocket: PocketLike): Promise<BudgetPeriod> {
  const current = getCurrentPeriod();

  if (pocket.endDate < current.startDate) {
    const updated = await prisma.pocket.update({
      where: { id: pocket.id },
      data: { startDate: current.startDate, endDate: current.endDate },
    });
    return { startDate: updated.startDate, endDate: updated.endDate };
  }

  return { startDate: pocket.startDate, endDate: pocket.endDate };
}