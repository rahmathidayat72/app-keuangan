// app-web/src/app/dashboard/activity-logs/page.tsx
'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useRole } from '@/context/RoleContext';

interface LogEntry {
  id: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  description: string;
  createdAt: string;
  metadata?: Record<string, unknown> | null;
  user?: { id: string; name: string | null; email: string; role: string } | null;
  household?: { id: string; name: string } | null;
}

interface HouseholdOption {
  id: string;
  name: string;
}

const ACTION_STYLES: Record<string, string> = {
  CREATE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  UPDATE: 'bg-blue-50 text-blue-700 border-blue-200',
  DELETE: 'bg-rose-50 text-rose-700 border-rose-200',
  RESTORE: 'bg-amber-50 text-amber-700 border-amber-200',
  ALLOCATE: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  REMOVE: 'bg-rose-50 text-rose-700 border-rose-200',
};

const ACTION_LABELS: Record<string, string> = {
  CREATE_TRANSACTION: 'Tambah Transaksi',
  CREATE_INCOME: 'Tambah Pemasukan',
  CREATE_EXPENSE: 'Tambah Pengeluaran',
  UPDATE_TRANSACTION: 'Edit Transaksi',
  DELETE_TRANSACTION: 'Hapus Transaksi',
  CREATE_WALLET: 'Tambah Rekening',
  UPDATE_WALLET: 'Edit Rekening',
  DELETE_WALLET: 'Hapus Rekening',
  CREATE_POCKET: 'Tambah Kantong',
  UPDATE_POCKET: 'Edit Kantong',
  DELETE_POCKET: 'Hapus Kantong',
  CREATE_CATEGORY: 'Tambah Kategori',
  UPDATE_CATEGORY: 'Edit Kategori',
  DELETE_CATEGORY: 'Hapus Kategori',
  CREATE_SAVINGS_GOAL: 'Tambah Target Tabungan',
  ALLOCATE_SAVINGS: 'Alokasi Tabungan',
  RESTORE: 'Pulihkan Data',
  REMOVE_USER: 'Keluarkan Anggota',
};

const getActionGroup = (action: string) => {
  if (action.startsWith('CREATE_')) return 'CREATE';
  if (action.startsWith('UPDATE_')) return 'UPDATE';
  if (action.startsWith('DELETE_')) return 'DELETE';
  if (action === 'RESTORE') return 'RESTORE';
  if (action === 'ALLOCATE_SAVINGS') return 'ALLOCATE';
  if (action === 'REMOVE_USER') return 'REMOVE';
  return 'UPDATE';
};

const ENTITY_OPTIONS = [
  { value: '', label: 'Semua Entitas' },
  { value: 'TRANSACTION', label: 'Transaksi' },
  { value: 'WALLET', label: 'Wallet & Rekening' },
  { value: 'POCKET', label: 'Kantong' },
  { value: 'CATEGORY', label: 'Kategori' },
  { value: 'SAVINGS_GOAL', label: 'Tabungan' },
  { value: 'USER', label: 'Anggota' },
];

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) + ' ' +
  new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

const ActivityLogsPage = () => {
  const { currentRole } = useRole();
  const isAdmin = currentRole === 'ADMIN' || currentRole === 'SUPER_ADMIN';
  const isSuperAdmin = currentRole === 'SUPER_ADMIN';

  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [households, setHouseholds] = useState<HouseholdOption[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [entityType, setEntityType] = useState('');
  const [householdId, setHouseholdId] = useState('');
  const [loading, setLoading] = useState(true);

  const loadLogs = useCallback(() => {
    const params = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (entityType) params.set('entityType', entityType);
    if (isSuperAdmin && householdId) params.set('householdId', householdId);

    fetch(`/api/activity-logs?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) {
          setLogs([]);
          setTotal(0);
          return;
        }
        setLogs(data.logs || []);
        setTotal(data.total || 0);
        if (isSuperAdmin && data.households) setHouseholds(data.households);
      })
      .finally(() => setLoading(false));
  }, [page, limit, entityType, householdId, isSuperAdmin]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  if (!isAdmin) {
    return (
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-200/60 dark:border-gray-700/60 pb-4">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-red-500">Access Restricted</span>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--title-color)] tracking-tight">Log Aktivitas</h2>
          </div>
        </div>
        <div className="border-l-4 border-red-500 bg-red-50 dark:bg-red-500/10 p-4 rounded-r-xl text-red-800 dark:text-red-400 text-sm" role="alert">
          <p className="font-bold flex items-center gap-2">
            <i className="fas fa-exclamation-triangle"></i> Akses Ditolak:
          </p>
          <p className="mt-1 text-xs sm:text-sm">Halaman ini hanya dapat diakses oleh Kepala Keluarga (Admin) atau Super Admin.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-200/60 dark:border-gray-700/60 pb-4">
        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--theme-color)]">
            Audit &amp; Activity Trail
          </span>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--title-color)] tracking-tight">
            Log Aktivitas
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {isSuperAdmin
              ? 'Super Admin: melihat seluruh log aktivitas semua keluarga tanpa batasan.'
              : 'Riwayat aksi & perubahan data dalam keluarga Anda.'}
          </p>
        </div>
        {isSuperAdmin && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-purple-100 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-500/30 shrink-0">
            <i className="fas fa-crown text-xs"></i> SUPER ADMIN
          </span>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 flex-wrap">
        <select
          value={entityType}
          onChange={(e) => {
            setEntityType(e.target.value);
            setPage(1);
          }}
          className="w-full sm:w-52 rounded-xl border border-gray-200 dark:border-gray-600 dark:bg-[#0d1526] dark:text-gray-200 px-3 py-2 text-xs sm:text-sm shadow-xs focus:outline-none focus:border-[var(--theme-color)]"
        >
          {ENTITY_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>

        {isSuperAdmin && (
          <select
            value={householdId}
            onChange={(e) => {
              setHouseholdId(e.target.value);
              setPage(1);
            }}
            className="w-full sm:w-60 rounded-xl border border-gray-200 dark:border-gray-600 dark:bg-[#0d1526] dark:text-gray-200 px-3 py-2 text-xs sm:text-sm shadow-xs focus:outline-none focus:border-[var(--theme-color)]"
          >
            <option value="">Semua Keluarga</option>
            {households.map((h) => (
              <option key={h.id} value={h.id}>{h.name}</option>
            ))}
          </select>
        )}

        <div className="flex items-center gap-2 ml-auto">
          <select
            value={limit}
            onChange={(e) => {
              setLimit(Number(e.target.value));
              setPage(1);
            }}
            className="rounded-xl border border-gray-200 dark:border-gray-600 dark:bg-[#0d1526] dark:text-gray-200 px-3 py-2 text-xs shadow-xs focus:outline-none focus:border-[var(--theme-color)]"
          >
            <option value={10}>10/halaman</option>
            <option value={20}>20/halaman</option>
            <option value={50}>50/halaman</option>
          </select>
          <button
            type="button"
            onClick={loadLogs}
            className="rounded-xl px-4 py-2 text-xs font-bold text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700/40 transition-all"
          >
            <i className="fas fa-sync-alt mr-1.5"></i>Muat Ulang
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="nex-card">
        {loading ? (
          <p className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">Memuat log aktivitas...</p>
        ) : logs.length === 0 ? (
          <p className="py-10 text-center text-xs sm:text-sm text-gray-500 dark:text-gray-400">
            <i className="fas fa-history text-xl block mb-2 text-gray-300 dark:text-gray-600"></i>
            Belum ada aktivitas yang tercatat.
          </p>
        ) : (
        <div className="mt-1 overflow-x-auto -mx-2 sm:mx-0">
          <table className="nex-table min-w-[760px] w-full">
            <thead>
              <tr>
                <th>Waktu</th>
                {isSuperAdmin && <th>Keluarga</th>}
                <th>Pengguna</th>
                <th>Tindakan</th>
                <th>Deskripsi</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => {
                const group = getActionGroup(log.action);
                const actionStyle = ACTION_STYLES[group] || ACTION_STYLES.UPDATE;
                const actionLabel = ACTION_LABELS[log.action] || log.action.replace(/_/g, ' ');
                return (
                  <tr key={log.id} className="align-top">
                    <td className="text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">{formatDate(log.createdAt)}</td>
                    {isSuperAdmin && (
                      <td>
                        <span className="inline-flex items-center gap-1 text-xs text-gray-600 dark:text-gray-300 font-semibold">
                          <i className="fas fa-home text-gray-400 dark:text-gray-500 text-[10px]"></i>
                          {log.household?.name || 'Sistem'}
                        </span>
                      </td>
                    )}
                    <td>
                      <div className="flex items-center gap-2">
                        <span className="h-7 w-7 rounded-full flex items-center justify-center text-[10px] font-extrabold text-white bg-[var(--theme-color)] shrink-0">
                          {(log.user?.name || log.user?.email || '?').slice(0, 2).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-gray-800 dark:text-gray-100 truncate">{log.user?.name || log.user?.email || 'Sistem'}</p>
                          <p className="text-[10px] text-gray-400 dark:text-gray-500">{log.user?.role || '-'}</p>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold border ${actionStyle} dark:bg-transparent`}>
                        {actionLabel}
                      </span>
                    </td>
                    <td className="text-xs text-gray-600 dark:text-gray-300 min-w-[240px]">{log.description}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        )}

        {!loading && totalPages > 1 && (
          <div className="flex items-center justify-between pt-4 border-t border-gray-100 dark:border-gray-700 mt-4 text-xs">
            <span className="text-gray-500 dark:text-gray-400">
              Halaman {page} dari {totalPages} ({total} log)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg px-3 py-1.5 font-bold border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-300 disabled:opacity-40 hover:bg-gray-50 dark:hover:bg-gray-700/40 transition-all"
              >
                <i className="fas fa-chevron-left mr-1 text-[10px]"></i>Sebelumnya
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-lg px-3 py-1.5 font-bold border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-300 disabled:opacity-40 hover:bg-gray-50 dark:hover:bg-gray-700/40 transition-all"
              >
                Berikutnya<i className="fas fa-chevron-right ml-1 text-[10px]"></i>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ActivityLogsPage;