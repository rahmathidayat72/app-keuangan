// app-web/src/data/mockPockets.ts

export const mockPockets = [
  {
    id: 'P001',
    userId: 'U001',
    userName: 'Ayah',
    name: 'Kantong Bensin',
    monthlyLimit: 1000000,
    usedAmount: 550000,
  },
  {
    id: 'P002',
    userId: 'U001',
    userName: 'Ayah',
    name: 'Kantong Jajan Ayah',
    monthlyLimit: 750000,
    usedAmount: 600000, // Mendekati limit
  },
  {
    id: 'P003',
    userId: 'U002',
    userName: 'Ibu',
    name: 'Kantong Dapur',
    monthlyLimit: 2000000,
    usedAmount: 2200000, // Over budget
  },
  {
    id: 'P004',
    userId: 'U002',
    userName: 'Ibu',
    name: 'Kantong Belanja Bulanan',
    monthlyLimit: 1500000,
    usedAmount: 1100000,
  },
  {
    id: 'P005',
    userId: 'U003',
    userName: 'Anak 1',
    name: 'Uang Saku Anak 1',
    monthlyLimit: 500000,
    usedAmount: 300000,
  },
];

export const getPocketSummary = () => {
  const totalLimit = mockPockets.reduce((sum, pocket) => sum + pocket.monthlyLimit, 0);
  const totalUsed = mockPockets.reduce((sum, pocket) => sum + pocket.usedAmount, 0);
  const totalRemaining = totalLimit - totalUsed;
  const overBudgetPockets = mockPockets.filter(pocket => pocket.usedAmount > pocket.monthlyLimit).length;

  return {
    totalLimit,
    totalUsed,
    totalRemaining,
    overBudgetPockets,
  };
};
