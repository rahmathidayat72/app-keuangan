// app-web/src/data/mockSavings.ts

export const mockSavingsGoals = [
  {
    id: 'SG001',
    name: 'Dana Darurat',
    targetAmount: 30000000,
    currentAmount: 25000000,
    targetDate: '2027-01-01',
    icon: 'fa-solid fa-shield-halved', // Contoh icon
    description: 'Dana untuk kebutuhan tak terduga.',
  },
  {
    id: 'SG002',
    name: 'Pendidikan Anak',
    targetAmount: 50000000,
    currentAmount: 30000000,
    targetDate: '2028-07-01',
    icon: 'fa-solid fa-graduation-cap',
    description: 'Tabungan untuk biaya pendidikan anak.',
  },
  {
    id: 'SG003',
    name: 'Liburan Keluarga',
    targetAmount: 20000000,
    currentAmount: 10000000,
    targetDate: '2026-12-31',
    icon: 'fa-solid fa-plane',
    description: 'Liburan ke Bali akhir tahun.',
  },
];

export const getOverallSavingsSummary = () => {
  const totalTarget = mockSavingsGoals.reduce((sum, goal) => sum + goal.targetAmount, 0);
  const totalCurrent = mockSavingsGoals.reduce((sum, goal) => sum + goal.currentAmount, 0);
  const percentageAchieved = totalTarget > 0 ? (totalCurrent / totalTarget) * 100 : 0;
  const remainingAmount = totalTarget - totalCurrent;

  return {
    totalTarget,
    totalCurrent,
    percentageAchieved,
    remainingAmount,
  };
};

export const mockSavingsHistory = [
  { id: 'SH001', date: '2026-07-28', goal: 'Dana Darurat', amount: 5000000, wallet: 'BCA' },
  { id: 'SH002', date: '2026-07-20', goal: 'Pendidikan Anak', amount: 3000000, wallet: 'Mandiri' },
  { id: 'SH003', date: '2026-07-15', goal: 'Dana Darurat', amount: 2000000, wallet: 'Cash' },
  { id: 'SH004', date: '2026-07-01', goal: 'Liburan Keluarga', amount: 1000000, wallet: 'BCA' },
];
