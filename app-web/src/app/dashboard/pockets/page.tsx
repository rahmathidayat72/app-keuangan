// app-web/src/app/dashboard/pockets/page.tsx
'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useRole } from '@/context/RoleContext';
import PocketModal from '@/components/ui/PocketModal';

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(value);

interface PocketData {
  id: string;
  name: string;
  limitAmount: number;
  usedAmount: number;
  userName: string;
  userId: string;
}

const PocketBudgetTrackerPage = () => {
  const { currentRole } = useRole();
  const [pockets, setPockets] = useState<PocketData[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const loadPockets = useCallback(() => {
    fetch('/api/pockets')
      .then((r) => (r.ok ? r.json() : []))
      .then((data: Array<{ id: string; name: string; limitAmount: number | string; usedAmount: number; userId: string; user?: { name?: string | null } }>) => {
        setPockets(
          data.map((p) => ({
            id: p.id,
            name: p.name,
            limitAmount: Number(p.limitAmount),
            usedAmount: Number(p.usedAmount || 0),
            userName: p.user?.name || 'Anggota',
            userId: p.userId,
          }))
        );
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadPockets();
  }, [loadPockets]);

  const getStatusBadgeClass = (used: number, limit: number) => {
    const percentage = (used / limit) * 100;
    if (percentage >= 100) return 'danger';
    if (percentage >= 75) return 'warning';
    return 'success';
  };

  const totalLimit = pockets.reduce((a, p) => a + p.limitAmount, 0);
  const totalUsed = pockets.reduce((a, p) => a + p.usedAmount, 0);
  const totalRemaining = totalLimit - totalUsed;

  const pocketsByUser = pockets.reduce((acc, pocket) => {
    if (!acc[pocket.userName]) acc[pocket.userName] = [];
    acc[pocket.userName].push(pocket);
    return acc;
  }, {} as Record<string, PocketData[]>);

  return (
    <div className="space-y-6">
      {loading && (
        <div className="flex items-center justify-center py-16">
          <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
          <span className="ml-3 text-sm font-semibold text-gray-500">Memuat kantong...</span>
        </div>
      )}
      {!loading && (
      <>
      {/* Responsive Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-200/60 pb-4">
        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--theme-color)]">
            Budget Management
          </span>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--title-color)] tracking-tight">
            Pocket Budget Tracker
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
            Pantau penggunaan jatah & limit tiap kantong anggaran keluarga.
          </p>
        </div>
        {currentRole === 'ADMIN' && (
          <div className="shrink-0">
            <button onClick={() => setModalOpen(true)} className="nex-btn-success w-full sm:w-auto text-xs sm:text-sm py-2.5 px-4">
              <i className="fas fa-plus mr-2"></i>Tambah Kantong Baru
            </button>
          </div>
        )}
      </div>

      {/* Summary Cards */}
      <div className="nex-stat-grid">
        <div className="nex-card nex-pocket-card">
          <div>
            <h6>Total Limit Kantong</h6>
            <div className="amount text-[var(--theme-color)] mt-1">{formatCurrency(totalLimit)}</div>
          </div>
        </div>
        <div className="nex-card nex-pocket-card">
          <div>
            <h6>Total Terpakai</h6>
            <div className="amount text-[var(--theme-color-3)] mt-1">{formatCurrency(totalUsed)}</div>
          </div>
        </div>
        <div className="nex-card nex-pocket-card">
          <div>
            <h6>Sisa Jatah</h6>
            <div className="amount text-[var(--theme-color-2)] mt-1">{formatCurrency(totalRemaining)}</div>
          </div>
        </div>
      </div>

      {Object.keys(pocketsByUser).length === 0 && (
        <div className="nex-card text-center py-8 text-gray-500">
          <i className="fas fa-wallet text-3xl mb-2 text-gray-300"></i>
          <p>Tidak ada kantong yang tersedia untuk Anda.</p>
        </div>
      )}

      {Object.keys(pocketsByUser).map((userName) => (
        <div key={userName} className="space-y-3">
          <div className="flex items-center gap-2">
            <i className="fas fa-user-circle text-[var(--theme-color)]"></i>
            <h4 className="text-base sm:text-lg font-bold text-[var(--title-color)]">{userName}&apos;s Pockets</h4>
          </div>
          <div className="nex-card-grid three">
            {pocketsByUser[userName].map((pocket) => {
              const percentageUsed = (pocket.usedAmount / pocket.limitAmount) * 100;
              const statusBadgeClass = getStatusBadgeClass(pocket.usedAmount, pocket.limitAmount);
              const statusText = percentageUsed >= 100 ? 'Melebihi Limit!' : percentageUsed >= 75 ? 'Mendekati Limit' : 'Aman';

              return (
                <div key={pocket.id} className="nex-card nex-pocket-card">
                  <div className="nex-card-header flex justify-between items-start gap-2 mb-2">
                    <h6 className="font-bold text-gray-800 line-clamp-1">{pocket.name}</h6>
                    <span className={`nex-status-badge ${statusBadgeClass} shrink-0`}>{statusText}</span>
                  </div>
                  <div className="amount font-bold text-gray-900 my-2 leading-tight">
                    <span>{formatCurrency(pocket.usedAmount)}</span>
                    <span className="text-xs font-normal text-gray-400 block sm:inline sm:ml-1">
                      / {formatCurrency(pocket.limitAmount)}
                    </span>
                  </div>
                  <div className="nex-progress-bar mt-2">
                    <div className={`nex-progress-bar-fill ${statusBadgeClass}`} style={{ width: `${Math.min(100, percentageUsed)}%` }}></div>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs text-gray-500">
                    <span className="font-semibold">{percentageUsed.toFixed(0)}% Terpakai</span>
                    {currentRole === 'ADMIN' && (
                      <div className="flex gap-3">
                        <button className="text-gray-400 hover:text-blue-600 transition-colors" title="Edit"><i className="fas fa-edit"></i></button>
                        <button className="text-gray-400 hover:text-red-500 transition-colors" title="Delete"><i className="fas fa-trash"></i></button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
      </>
      )}

      <PocketModal isOpen={modalOpen} onClose={() => setModalOpen(false)} onSaved={loadPockets} />
    </div>
  );
};

export default PocketBudgetTrackerPage;

