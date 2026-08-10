// app-web/src/app/dashboard/savings/page.tsx
'use client';

import React, { useEffect, useState, useCallback } from 'react';
import SavingsModal from '@/components/ui/SavingsModal';

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(value);

interface Contribution {
  id: string;
  amount: number | string;
  createdAt: string;
  note?: string | null;
  wallet?: { name: string } | null;
  goal?: { name: string } | null;
}

interface Goal {
  id: string;
  name: string;
  targetAmount: number | string;
  currentAmount: number | string;
  targetDate?: string | null;
  user?: { name?: string | null } | null;
  contributions?: Contribution[];
}

const SavingsGoalPage = () => {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<{ type: 'addGoal' | 'allocateFund'; goalId?: string } | null>(null);

  const loadGoals = useCallback(() => {
    fetch('/api/savings')
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setGoals(data))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadGoals();
  }, [loadGoals]);

  const totalTarget = goals.reduce((a, g) => a + Number(g.targetAmount), 0);
  const totalCurrent = goals.reduce((a, g) => a + Number(g.currentAmount), 0);
  const percentageAchieved = totalTarget > 0 ? Math.min(100, (totalCurrent / totalTarget) * 100) : 0;
  const remainingAmount = Math.max(0, totalTarget - totalCurrent);

  const allContributions = goals
    .flatMap((g) =>
      (g.contributions || []).map((c) => ({ ...c, goalName: g.name }))
    )
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 20);

  const getProgressBarColor = (percentage: number) => {
    if (percentage >= 100) return 'text-[var(--theme-color-2)]';
    if (percentage >= 75) return 'text-[var(--theme-color-5)]';
    return 'text-[var(--theme-color)]';
  };

  const getProgressBarFillClass = (percentage: number) => {
    if (percentage >= 100) return 'bg-[var(--theme-color-2)]';
    if (percentage >= 75) return 'bg-[var(--theme-color-5)]';
    return 'bg-[var(--theme-color)]';
  };

  return (
    <div className="space-y-6">
      {loading && (
        <div className="flex items-center justify-center py-16">
          <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
          <span className="ml-3 text-sm font-semibold text-gray-500 dark:text-gray-400">Memuat target tabungan...</span>
        </div>
      )}
      {!loading && (
      <>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-200/60 dark:border-gray-700/60 pb-4">
        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--theme-color)]">
            Savings Tracker
          </span>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--title-color)] tracking-tight">
            Savings Goal Progress
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            Pantau kemajuan dan kontribusi target tabungan keluarga.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 shrink-0">
          <button onClick={() => setModal({ type: 'addGoal' })} className="nex-btn-success text-xs sm:text-sm py-2.5 px-4">
            <i className="fas fa-plus mr-1.5"></i>Tambah Target
          </button>
          <button onClick={() => setModal({ type: 'allocateFund' })} className="nex-btn-primary text-xs sm:text-sm py-2.5 px-4">
            <i className="fas fa-coins mr-1.5"></i>Alokasikan Dana
          </button>
        </div>
      </div>

      {/* Overall Progress Card */}
      <div className="nex-card nex-savings-card text-center py-6">
        <h6 className="mb-4 text-sm sm:text-base font-bold text-gray-700 dark:text-gray-300">Progress Tabungan Keluarga Keseluruhan</h6>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-6 sm:gap-10">
          <div className="relative h-28 w-28 sm:h-32 sm:w-32 shrink-0">
            <svg className="h-full w-full" viewBox="0 0 100 100">
              <circle className="text-gray-100 dark:text-gray-700" strokeWidth="10" stroke="currentColor" fill="transparent" r="40" cx="50" cy="50" />
              <circle
                className={`${getProgressBarColor(percentageAchieved)}`}
                strokeWidth="10"
                strokeDasharray={40 * 2 * Math.PI}
                strokeDashoffset={40 * 2 * Math.PI - (percentageAchieved / 100) * (40 * 2 * Math.PI)}
                strokeLinecap="round"
                stroke="currentColor"
                fill="transparent"
                r="40"
                cx="50"
                cy="50"
                style={{ transition: 'stroke-dashoffset 0.5s ease-out', transform: 'rotate(-90deg)', transformOrigin: '50% 50%' }}
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-xl sm:text-2xl font-black text-[var(--title-color)]">{percentageAchieved.toFixed(0)}%</span>
            </div>
          </div>
          <div className="text-left space-y-2">
            <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300">Target: <strong className="text-[var(--theme-color)] text-sm sm:text-base">{formatCurrency(totalTarget)}</strong></p>
            <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300">Terkumpul: <strong className="text-[var(--theme-color-2)] text-sm sm:text-base">{formatCurrency(totalCurrent)}</strong></p>
            <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300">Sisa Jarak: <strong className="text-[var(--theme-color-3)] text-sm sm:text-base">{formatCurrency(remainingAmount)}</strong></p>
          </div>
        </div>
      </div>

      {/* Individual Goals */}
      <div>
        <h3 className="text-base sm:text-lg font-bold mb-3 text-gray-800 dark:text-gray-100 flex items-center gap-2">
          <i className="fas fa-bullseye text-[var(--theme-color)]"></i> Target Tabungan Individual
        </h3>
        {goals.length === 0 ? (
          <div className="nex-card text-center py-10 text-gray-500 dark:text-gray-400">
            <i className="fas fa-piggy-bank text-3xl mb-2 text-gray-300 dark:text-gray-600"></i>
            <p className="text-sm">Belum ada target tabungan. Klik <strong>Tambah Target</strong> untuk membuat.</p>
          </div>
        ) : (
        <div className="nex-card-grid three">
          {goals.map((goal) => {
            const percentage = Number(goal.targetAmount) > 0 ? (Number(goal.currentAmount) / Number(goal.targetAmount)) * 100 : 0;
            const fillClass = getProgressBarFillClass(percentage);
            const remainingDays = goal.targetDate
              ? Math.ceil((new Date(goal.targetDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))
              : null;

            return (
              <div key={goal.id} className="nex-card nex-savings-card flex flex-col justify-between">
                <div>
                  <div className="nex-card-header flex justify-between items-start gap-2 mb-1">
                    <h6 className="font-bold text-gray-800 dark:text-gray-100 line-clamp-1">{goal.name}</h6>
                    <span className={`nex-status-badge ${percentage >= 100 ? 'success' : 'primary'} shrink-0`}>
                      {percentage >= 100 ? 'Tercapai' : `${percentage.toFixed(0)}%`}
                    </span>
                  </div>
                  <p className="status-text text-xs text-gray-500 dark:text-gray-400 mb-2">{goal.user?.name ? `Oleh: ${goal.user.name}` : 'Target keluarga'}</p>
                  <div className="amount font-bold text-gray-900 dark:text-gray-100 my-1 leading-tight">
                    <span>{formatCurrency(Number(goal.currentAmount))}</span>
                    <span className="text-xs font-normal text-gray-400 dark:text-gray-500 block sm:inline sm:ml-1">
                      / {formatCurrency(Number(goal.targetAmount))}
                    </span>
                  </div>
                  <div className="nex-progress-bar mt-2">
                    <div className={`nex-progress-bar-fill ${fillClass}`} style={{ width: `${Math.min(100, percentage)}%` }}></div>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                    {remainingDays !== null && remainingDays > 0 && percentage < 100 ? (
                      <span>Sisa {remainingDays} hari</span>
                    ) : goal.targetDate ? (
                      <span>Target: {new Date(goal.targetDate).toLocaleDateString('id-ID')}</span>
                    ) : (
                      <span>Tanpa batas waktu</span>
                    )}
                    {percentage >= 100 && <span className="font-medium text-[var(--theme-color-2)]">Target Tercapai!</span>}
                  </div>
                </div>
                <div className="mt-4 text-right">
                  <button
                    onClick={() => setModal({ type: 'allocateFund', goalId: goal.id })}
                    className="nex-btn-primary nex-btn-sm w-full sm:w-auto"
                  >
                    Alokasikan Dana
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        )}
      </div>

      {/* History Table */}
      <div className="nex-card">
        <div className="nex-card-header flex items-center justify-between">
          <h6 className="font-bold text-gray-800 dark:text-gray-100">Riwayat Kontribusi Tabungan</h6>
        </div>
        <div className="mt-3 overflow-x-auto -mx-2 sm:mx-0">
          {allContributions.length === 0 ? (
            <p className="py-6 text-center text-xs sm:text-sm text-gray-500 dark:text-gray-400">Belum ada kontribusi tabungan.</p>
          ) : (
          <table className="nex-table min-w-[500px] w-full">
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Tujuan Tabungan</th>
                <th>Sumber Wallet</th>
                <th className="text-right">Jumlah</th>
              </tr>
            </thead>
            <tbody>
              {allContributions.map((entry) => (
                <tr key={entry.id}>
                  <td>{new Date(entry.createdAt).toLocaleDateString('id-ID')}</td>
                  <td className="font-medium text-gray-800 dark:text-gray-200">{entry.goalName}</td>
                  <td><span className="inline-flex items-center gap-1 text-xs bg-gray-100 dark:bg-gray-700/60 text-gray-700 dark:text-gray-300 px-2 py-0.5 rounded">{entry.wallet?.name || '-'}</span></td>
                  <td className="text-right font-bold text-[var(--theme-color-2)]">+ {formatCurrency(Number(entry.amount))}</td>
                </tr>
              ))}
            </tbody>
          </table>
          )}
        </div>
      </div>
      </>
      )}

      <SavingsModal
        isOpen={modal !== null}
        onClose={() => setModal(null)}
        type={modal?.type || 'addGoal'}
        goalId={modal?.goalId}
        onSaved={loadGoals}
      />
    </div>
  );
};

export default SavingsGoalPage;

