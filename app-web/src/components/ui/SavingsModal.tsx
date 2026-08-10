// app-web/src/components/ui/SavingsModal.tsx
'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';

interface SavingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: 'addGoal' | 'allocateFund';
  goalId?: string;
  onSaved: () => void;
}

interface Goal {
  id: string;
  name: string;
}
interface Wallet {
  id: string;
  name: string;
  balance: number | string;
}

const SavingsModal: React.FC<SavingsModalProps> = ({ isOpen, onClose, type, goalId, onSaved }) => {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [goalName, setGoalName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [selectedGoal, setSelectedGoal] = useState(goalId || '');
  const [selectedWallet, setSelectedWallet] = useState('');
  const [amountToAllocate, setAmountToAllocate] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (goalId) setSelectedGoal(goalId);

    const p1 = fetch('/api/savings').then((r) => (r.ok ? r.json() : []));
    const p2 = fetch('/api/wallets').then((r) => (r.ok ? r.json() : []));

    Promise.all([p1, p2])
      .then(([goalsData, walletsData]) => {
        setGoals(goalsData);
        setWallets(walletsData);
        if (walletsData.length > 0) setSelectedWallet(walletsData[0].id);
        if (!goalId && goalsData.length > 0) setSelectedGoal(goalsData[0].id);
      })
      .catch(() => {
        setGoals([]);
        setWallets([]);
      });
  }, [isOpen, goalId]);

  if (!isOpen || !mounted) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (type === 'addGoal') {
        const res = await fetch('/api/savings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: goalName.trim(),
            targetAmount: Number(targetAmount),
            targetDate: targetDate || undefined,
          }),
        });
        const data = await res.json();
        if (res.ok) {
          setGoalName('');
          setTargetAmount('');
          setTargetDate('');
          onSaved();
          onClose();
        } else {
          setError(data?.message || 'Gagal menambah target.');
        }
      } else {
        const res = await fetch('/api/savings/allocate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            goalId: selectedGoal,
            walletId: selectedWallet,
            amount: Number(amountToAllocate),
          }),
        });
        const data = await res.json();
        if (res.ok) {
          setAmountToAllocate('');
          onSaved();
          onClose();
        } else {
          setError(data?.message || 'Gagal mengalokasikan dana.');
        }
      }
    } catch {
      setError('Terjadi kesalahan sistem.');
    } finally {
      setSaving(false);
    }
  };

  const modalContent = (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-md flex items-center justify-center z-[9999] p-4 transition-all duration-300">
      <div className="bg-white/95 dark:bg-[#131c2e]/95 backdrop-blur-xl rounded-2xl border border-white/60 dark:border-gray-700 shadow-2xl p-6 sm:p-7 w-full max-w-md relative transition-all animate-scaleIn max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-700 pb-3 mb-5">
          <div className="flex items-center gap-2.5">
            <span className="h-9 w-9 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-sm font-bold shadow-xs">
              <i className={`fas ${type === 'addGoal' ? 'fa-bullseye' : 'fa-coins'}`}></i>
            </span>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[var(--title-color)] leading-snug">
                {type === 'addGoal' ? 'Tambah Target Tabungan Baru' : 'Alokasikan Dana ke Tabungan'}
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {type === 'addGoal' ? 'Buat rencana dan alokasi impian keuangan' : 'Transfer saldo dompet ke target tabungan'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="h-8 w-8 rounded-full bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 flex items-center justify-center transition-all"
          >
            <i className="fas fa-times text-xs"></i>
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-50/90 dark:bg-red-500/10 border border-red-200/80 dark:border-red-500/30 text-red-700 dark:text-red-400 text-xs font-semibold flex items-center gap-2">
            <i className="fas fa-exclamation-circle text-red-500 text-sm"></i>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {type === 'addGoal' ? (
            <>
              <div>
                <label htmlFor="goalName" className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                  Nama Tujuan Tabungan
                </label>
                <input
                  type="text"
                  id="goalName"
                  value={goalName}
                  onChange={(e) => setGoalName(e.target.value)}
                  placeholder="Contoh: Dana Darurat, Liburan Keluarga"
                  className="w-full rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50/60 dark:bg-[#0d1526] px-3.5 py-2.5 text-xs sm:text-sm font-medium text-gray-800 dark:text-gray-200 outline-none focus:bg-white dark:focus:bg-[#0d1526] focus:border-[var(--theme-color)] focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-500/30 transition-all shadow-xs"
                  required
                />
              </div>
              <div>
                <label htmlFor="targetAmount" className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                  Target Nominal (IDR)
                </label>
                <input
                  type="number"
                  id="targetAmount"
                  value={targetAmount}
                  onChange={(e) => setTargetAmount(e.target.value)}
                  placeholder="Contoh: 10000000"
                  className="w-full rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50/60 dark:bg-[#0d1526] px-3.5 py-2.5 text-xs sm:text-sm font-medium text-gray-800 dark:text-gray-200 outline-none focus:bg-white dark:focus:bg-[#0d1526] focus:border-[var(--theme-color)] focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-500/30 transition-all shadow-xs"
                  required
                />
              </div>
              <div>
                <label htmlFor="targetDate" className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                  Target Tanggal Pencapaian
                </label>
                <input
                  type="date"
                  id="targetDate"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50/60 dark:bg-[#0d1526] px-3.5 py-2.5 text-xs sm:text-sm font-medium text-gray-800 dark:text-gray-200 outline-none focus:bg-white dark:focus:bg-[#0d1526] focus:border-[var(--theme-color)] focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-500/30 transition-all shadow-xs"
                />
              </div>
            </>
          ) : (
            <>
              <div>
                <label htmlFor="selectedGoal" className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                  Pilih Tujuan Tabungan
                </label>
                <select
                  id="selectedGoal"
                  value={selectedGoal}
                  onChange={(e) => setSelectedGoal(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50/60 dark:bg-[#0d1526] px-3.5 py-2.5 text-xs sm:text-sm font-medium text-gray-800 dark:text-gray-200 outline-none focus:bg-white dark:focus:bg-[#0d1526] focus:border-[var(--theme-color)] focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-500/30 transition-all shadow-xs"
                  required
                >
                  <option value="">Pilih Tujuan</option>
                  {goals.map((g) => (
                    <option key={g.id} value={g.id}>{g.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="selectedWallet" className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                  Sumber Dana (Wallet)
                </label>
                <select
                  id="selectedWallet"
                  value={selectedWallet}
                  onChange={(e) => setSelectedWallet(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50/60 dark:bg-[#0d1526] px-3.5 py-2.5 text-xs sm:text-sm font-medium text-gray-800 dark:text-gray-200 outline-none focus:bg-white dark:focus:bg-[#0d1526] focus:border-[var(--theme-color)] focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-500/30 transition-all shadow-xs"
                  required
                >
                  <option value="">Pilih Wallet</option>
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="amountToAllocate" className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                  Nominal Alokasi (IDR)
                </label>
                <input
                  type="number"
                  id="amountToAllocate"
                  value={amountToAllocate}
                  onChange={(e) => setAmountToAllocate(e.target.value)}
                  placeholder="Contoh: 500000"
                  className="w-full rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50/60 dark:bg-[#0d1526] px-3.5 py-2.5 text-xs sm:text-sm font-medium text-gray-800 dark:text-gray-200 outline-none focus:bg-white dark:focus:bg-[#0d1526] focus:border-[var(--theme-color)] focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-500/30 transition-all shadow-xs"
                  required
                />
              </div>
            </>
          )}
          <div className="flex justify-end items-center gap-2.5 pt-3 border-t border-gray-100 dark:border-gray-700">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700/40 transition-all active:scale-95"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="nex-btn-primary rounded-xl text-xs sm:text-sm py-2.5 px-5 disabled:opacity-50 active:scale-95 shadow-sm"
            >
              {saving ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin mr-1.5 inline-block"></span>
                  Memproses...
                </>
              ) : (
                'Simpan'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};

export default SavingsModal;
