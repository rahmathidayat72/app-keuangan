// app-web/src/app/dashboard/pockets/page.tsx
'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useRole } from '@/context/RoleContext';
import PocketModal from '@/components/ui/PocketModal';
import ExportModal from '@/components/ui/ExportModal';

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(value);

const MONTHS = [
  { value: 1, label: 'Januari' },
  { value: 2, label: 'Februari' },
  { value: 3, label: 'Maret' },
  { value: 4, label: 'April' },
  { value: 5, label: 'Mei' },
  { value: 6, label: 'Juni' },
  { value: 7, label: 'Juli' },
  { value: 8, label: 'Agustus' },
  { value: 9, label: 'September' },
  { value: 10, label: 'Oktober' },
  { value: 11, label: 'November' },
  { value: 12, label: 'Desember' },
];

interface PocketData {
  id: string;
  name: string;
  limitAmount: number;
  usedAmount: number;
  userName: string;
  userId: string | null;
}

const PocketBudgetTrackerPage = () => {
  const { currentRole } = useRole();
  const [pockets, setPockets] = useState<PocketData[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPocket, setEditingPocket] = useState<PocketData | null>(null);
  const [exportOpen, setExportOpen] = useState(false);

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [periodLabel, setPeriodLabel] = useState('');

  const years = Array.from({ length: 3 }, (_, i) => currentYear - 2 + i);

  const loadPockets = useCallback(() => {
    const params = new URLSearchParams({ month: String(selectedMonth), year: String(selectedYear) });
    fetch(`/api/pockets?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) {
          setPockets([]);
          return;
        }
        const list = Array.isArray(data) ? data : data.pockets || [];
        setPockets(
          (list as Array<{ id: string; name: string; limitAmount: number | string; usedAmount: number; userId: string | null; user?: { name?: string | null } | null }>).map((p) => ({
            id: p.id,
            name: p.name,
            limitAmount: Number(p.limitAmount),
            usedAmount: Number(p.usedAmount || 0),
            userName: !p.userId ? 'Seluruh Anggota Keluarga' : p.user?.name || 'Anggota',
            userId: p.userId,
          }))
        );
        if (data.periodLabel) setPeriodLabel(data.periodLabel);
      })
      .finally(() => setLoading(false));
  }, [selectedMonth, selectedYear]);

  useEffect(() => {
    loadPockets();
  }, [loadPockets]);

  const goToCurrentMonth = () => {
    setSelectedMonth(currentMonth);
    setSelectedYear(currentYear);
  };

  const handleDelete = async (pocket: PocketData) => {
    if (!window.confirm(`Hapus kantong "${pocket.name}"? Transaksi terkait tetap tersimpan.`)) return;
    try {
      const res = await fetch(`/api/pockets/${pocket.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => null);
      if (res.ok) {
        loadPockets();
      } else {
        window.alert(data?.message || 'Gagal menghapus kantong.');
      }
    } catch {
      window.alert('Terjadi kesalahan sistem.');
    }
  };

  const openCreateModal = () => {
    setEditingPocket(null);
    setModalOpen(true);
  };

  const openEditModal = (pocket: PocketData) => {
    setEditingPocket(pocket);
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingPocket(null);
  };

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

  const isCurrentPeriod = selectedMonth === currentMonth && selectedYear === currentYear;

  return (
    <div className="space-y-6">
      {loading && (
        <div className="flex items-center justify-center py-16">
          <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
          <span className="ml-3 text-sm font-semibold text-gray-500 dark:text-gray-400">Memuat kantong...</span>
        </div>
      )}
      {!loading && (
      <>
      {/* Responsive Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-gray-200/60 dark:border-gray-700/60 pb-4">
        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--theme-color)]">
            Budget Management
          </span>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--title-color)] tracking-tight">
            Pocket Budget Tracker
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {periodLabel
              ? `Penggunaan kantong periode ${periodLabel}${isCurrentPeriod ? ' (bulan berjalan)' : ''}.`
              : 'Pantau penggunaan jatah & limit tiap kantong anggaran keluarga.'}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
          {/* Filter Bulan & Tahun */}
          <div className="flex items-center gap-2">
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="w-28 rounded-xl border border-gray-200 dark:border-gray-600 dark:bg-[#0d1526] dark:text-gray-200 px-3 py-2 text-xs sm:text-sm shadow-xs focus:outline-none focus:border-[var(--theme-color)]"
              aria-label="Pilih bulan"
            >
              {MONTHS.map((m) => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="w-24 rounded-xl border border-gray-200 dark:border-gray-600 dark:bg-[#0d1526] dark:text-gray-200 px-3 py-2 text-xs sm:text-sm shadow-xs focus:outline-none focus:border-[var(--theme-color)]"
              aria-label="Pilih tahun"
            >
              {years.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>

          {!isCurrentPeriod && (
            <button
              type="button"
              onClick={goToCurrentMonth}
              className="rounded-xl px-3.5 py-2 text-xs font-bold text-white bg-[var(--theme-color)] hover:opacity-90 transition-all active:scale-95"
            >
              <i className="fas fa-calendar-check mr-1.5"></i>Bulan Ini
            </button>
          )}

          {(currentRole === 'ADMIN' || currentRole === 'SUPER_ADMIN') && (
            <button onClick={openCreateModal} className="nex-btn-success w-full sm:w-auto text-xs sm:text-sm py-2.5 px-4">
              <i className="fas fa-plus mr-2"></i>Tambah Kantong Baru
            </button>
          )}

          <button onClick={() => setExportOpen(true)} className="nex-btn-primary w-full sm:w-auto text-xs sm:text-sm py-2.5 px-4">
            <i className="fas fa-file-excel mr-2"></i>Export .xlsx
          </button>
        </div>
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
        <div className="nex-card text-center py-8 text-gray-500 dark:text-gray-400">
          <i className="fas fa-wallet text-3xl mb-2 text-gray-300 dark:text-gray-600"></i>
          <p>Tidak ada kantong yang tersedia untuk Anda.</p>
        </div>
      )}

      {Object.keys(pocketsByUser).map((userName) => (
        <div key={userName} className="space-y-3">
          <div className="flex items-center gap-2">
            {userName === 'Seluruh Anggota Keluarga' ? (
              <i className="fas fa-people-group text-[var(--theme-color)]"></i>
            ) : (
              <i className="fas fa-user-circle text-[var(--theme-color)]"></i>
            )}
            <h4 className="text-base sm:text-lg font-bold text-[var(--title-color)]">{userName}&apos;s Pockets</h4>
          </div>
          <div className="nex-card-grid three">
            {pocketsByUser[userName].map((pocket) => {
              const percentageUsed = pocket.limitAmount > 0 ? (pocket.usedAmount / pocket.limitAmount) * 100 : 0;
              const statusBadgeClass = getStatusBadgeClass(pocket.usedAmount, pocket.limitAmount);
              const statusText = percentageUsed >= 100 ? 'Melebihi Limit!' : percentageUsed >= 75 ? 'Mendekati Limit' : 'Aman';

              return (
                <div key={pocket.id} className="nex-card nex-pocket-card">
                  <div className="nex-card-header flex justify-between items-start gap-2 mb-2">
                    <h6 className="font-bold text-gray-800 dark:text-gray-100 line-clamp-1">{pocket.name}</h6>
                    <span className={`nex-status-badge ${statusBadgeClass} shrink-0`}>{statusText}</span>
                  </div>
                  <div className="amount font-bold text-gray-900 dark:text-gray-100 my-2 leading-tight">
                    <span>{formatCurrency(pocket.usedAmount)}</span>
                    <span className="text-xs font-normal text-gray-400 dark:text-gray-500 block sm:inline sm:ml-1">
                      / {formatCurrency(pocket.limitAmount)}
                    </span>
                  </div>
                  <div className="nex-progress-bar mt-2">
                    <div className={`nex-progress-bar-fill ${statusBadgeClass}`} style={{ width: `${Math.min(100, percentageUsed)}%` }}></div>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                    <span className="font-semibold">{percentageUsed.toFixed(0)}% Terpakai</span>
                    {(currentRole === 'ADMIN' || currentRole === 'SUPER_ADMIN') && (
                      <div className="flex gap-3">
                        <button onClick={() => openEditModal(pocket)} className="text-gray-400 dark:text-gray-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors" title="Edit"><i className="fas fa-edit"></i></button>
                        <button onClick={() => handleDelete(pocket)} className="text-gray-400 dark:text-gray-500 hover:text-red-500 dark:hover:text-red-400 transition-colors" title="Delete"><i className="fas fa-trash"></i></button>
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

      <PocketModal key={editingPocket?.id ?? 'new'} isOpen={modalOpen} onClose={closeModal} onSaved={loadPockets} pocket={editingPocket} />
      <ExportModal isOpen={exportOpen} onClose={() => setExportOpen(false)} />
    </div>
  );
};

export default PocketBudgetTrackerPage;