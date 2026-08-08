// app-web/src/data/mockAnalytics.ts

export const mockMonthlySummary = [
  { month: 'Jan', income: 4000000, expense: 2400000 },
  { month: 'Feb', income: 3000000, expense: 1398000 },
  { month: 'Mar', income: 5000000, expense: 3800000 },
  { month: 'Apr', income: 4500000, expense: 3908000 },
  { month: 'May', income: 3800000, expense: 4800000 },
  { month: 'Jun', income: 4200000, expense: 3800000 },
  { month: 'Jul', income: 5000000, expense: 4300000 },
  { month: 'Aug', income: 4700000, expense: 4000000 },
  { month: 'Sep', income: 3500000, expense: 3000000 },
  { month: 'Oct', income: 4000000, expense: 3200000 },
  { month: 'Nov', income: 5500000, expense: 4500000 },
  { month: 'Dec', income: 6000000, expense: 4800000 },
];

export const mockCategoryExpenses = [
  { name: 'Makanan', value: 3000000, color: '#DC2626' }, // Merah
  { name: 'Transportasi', value: 1500000, color: '#EA580C' }, // Orange
  { name: 'Belanja', value: 2000000, color: '#FACC15' }, // Kuning
  { name: 'Tagihan', value: 2500000, color: '#10B981' }, // Hijau
  { name: 'Edukasi', value: 1000000, color: '#3B82F6' }, // Biru
  { name: 'Hiburan', value: 800000, color: '#8B5CF6' }, // Ungu
  { name: 'Lain-lain', value: 1200000, color: '#6B7280' }, // Abu-abu
];

export const mockRecentTransactions = [
  { id: 'T001', date: '2026-08-04', description: 'Makan siang di cafe', amount: 50000, type: 'EXPENSE', category: 'Makanan', wallet: 'Cash' },
  { id: 'T002', date: '2026-08-04', description: 'Beli bensin', amount: 100000, type: 'EXPENSE', category: 'Transportasi', wallet: 'Mandiri' },
  { id: 'T003', date: '2026-08-03', description: 'Gaji Bulanan', amount: 5000000, type: 'INCOME', category: 'Gaji', wallet: 'BCA' },
  { id: 'T004', date: '2026-08-03', description: 'Belanja bulanan', amount: 750000, type: 'EXPENSE', category: 'Belanja', wallet: 'BCA' },
  { id: 'T005', date: '2026-08-02', description: 'Bayar listrik', amount: 300000, type: 'EXPENSE', category: 'Tagihan', wallet: 'Mandiri' },
];

export const mockSummaryCards = {
  totalIncome: 5000000, // Misal untuk bulan berjalan
  totalExpense: 2300000, // Misal untuk bulan berjalan
  netCashFlow: 2700000,
  pocketUsed: 1500000,
};
