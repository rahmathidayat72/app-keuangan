// app-web/src/lib/categories/defaultCategories.ts
import { CategoryType } from "@prisma/client";

export const DEFAULT_EXPENSE_CATEGORIES: Array<{ name: string; type: CategoryType }> = [
  { name: "Makanan", type: "EXPENSE" },
  { name: "Transportasi", type: "EXPENSE" },
  { name: "Belanja", type: "EXPENSE" },
  { name: "Kesehatan", type: "EXPENSE" },
  { name: "Tagihan", type: "EXPENSE" },
  { name: "Pendidikan", type: "EXPENSE" },
  { name: "Hiburan", type: "EXPENSE" },
  { name: "Lainnya", type: "EXPENSE" },
];

export const DEFAULT_INCOME_CATEGORIES: Array<{ name: string; type: CategoryType }> = [
  { name: "Gaji", type: "INCOME" },
  { name: "Bonus", type: "INCOME" },
  { name: "Usaha", type: "INCOME" },
  { name: "Refund", type: "INCOME" },
  { name: "Pendapatan Lainnya", type: "INCOME" },
];

export const DEFAULT_CATEGORIES = [...DEFAULT_EXPENSE_CATEGORIES, ...DEFAULT_INCOME_CATEGORIES];