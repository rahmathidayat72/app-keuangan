// app-web/src/app/dashboard/trash/page.tsx
'use client';

import React, { useState, useEffect } from 'react';
import { useRole } from '@/context/RoleContext';

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(value);

interface TrashTransaction {
  id: string;
  date: string;
  deletedAt: string;
  description?: string | null;
  amount: number | string;
  type: 'INCOME' | 'EXPENSE';
  category?: { name: string } | null;
  wallet?: { name: string } | null;
  pocket?: { name: string } | null;
}

const TrashPage = () => {
  const { currentRole } = useRole();
  const [transactions, setTransactions] = useState<TrashTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('ALL');
  const [message, setMessage] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/households/trash')
      .then((r) => (r.ok ? r.json() : { transactions: [] }))
      .then((data) => setTransactions(data.transactions || []))
      .finally(() => setLoading(false));
  }, []);

  if (currentRole !== 'ADMIN' && currentRole !== 'SUPER_ADMIN') {
    return (
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-200/60 dark:border-gray-700/60 pb-4">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-red-500">
              Access Restricted
            </span>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--title-color)] tracking-tight">
              Trash & Restore
            </h2>
          </div>
        </div>
        <div className="border-l-4 border-red-500 bg-red-50 dark:bg-red-500/10 p-4 rounded-r-xl text-red-800 dark:text-red-400 text-sm" role="alert">
          <p className="font-bold flex items-center gap-2">
            <i className="fas fa-exclamation-triangle"></i> Akses Ditolak:
          </p>
          <p className="mt-1 text-xs sm:text-sm">Halaman ini hanya dapat diakses oleh Kepala Keluarga / Admin.</p>
        </div>
      </div>
    );
  }

  const filteredTransactions = transactions.filter((transaction) => {
    const matchesSearch =
      (transaction.description || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (transaction.category?.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (transaction.wallet?.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      transaction.id.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = filterType === 'ALL' || transaction.type === filterType;
    return matchesSearch && matchesType;
  });

  const handleRestore = async (transactionId: string) => {
    setBusyId(transactionId);
    setMessage(null);
    try {
      const res = await fetch('/api/households/trash/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'transaction', id: transactionId }),
      });
      const data = await res.json();
      if (res.ok) {
        setTransactions((prev) => prev.filter((t) => t.id !== transactionId));
        setMessage(`✅ ${data.message || 'Transaksi berhasil dipulihkan!'}`);
      } else {
        setMessage(`❌ ${data.message || 'Gagal memulihkan transaksi.'}`);
      }
    } catch {
      setMessage('❌ Terjadi kesalahan saat memulihkan transaksi.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-200/60 dark:border-gray-700/60 pb-4">
        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--theme-color)]">
            Data Recovery
          </span>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--title-color)] tracking-tight">
            Trash & Restore
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            Kelola data transaksi yang terhapus dan pulihkan bila diperlukan.
          </p>
        </div>
      </div>

      {message && (
        <div className="p-3.5 rounded-xl text-xs sm:text-sm font-semibold bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30 text-blue-800 dark:text-blue-300">
          {message}
        </div>
      )}

      <div className="bg-amber-50 dark:bg-amber-500/10 border-l-4 border-amber-500 text-amber-900 dark:text-amber-200 p-3.5 sm:p-4 rounded-r-xl text-xs sm:text-sm" role="alert">
        <p className="font-bold flex items-center gap-2 text-amber-800 dark:text-amber-400">
          <i className="fas fa-info-circle"></i> Informasi Penting:
        </p>
        <p className="mt-0.5 text-xs text-amber-700 dark:text-amber-300">
          Halaman ini khusus diakses oleh ADMIN untuk melihat dan memulihkan transaksi keluarga yang terhapus.
        </p>
      </div>

      {/* Filter and Search */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500 text-xs"></i>
          <input
            type="text"
            placeholder="Cari deskripsi, kategori, wallet, atau ID..."
            className="w-full rounded-xl border border-gray-200 dark:border-gray-600 dark:bg-[#0d1526] dark:text-gray-200 pl-9 pr-3 py-2 text-xs sm:text-sm shadow-xs focus:outline-none focus:border-[var(--theme-color)]"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <select
          className="w-full sm:w-48 rounded-xl border border-gray-200 dark:border-gray-600 dark:bg-[#0d1526] dark:text-gray-200 px-3 py-2 text-xs sm:text-sm shadow-xs focus:outline-none focus:border-[var(--theme-color)]"
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
        >
          <option value="ALL">Semua Tipe Transaksi</option>
          <option value="INCOME">Pemasukan</option>
          <option value="EXPENSE">Pengeluaran</option>
        </select>
      </div>

      {/* Responsive Table Card */}
      <div className="nex-card">
        <div className="nex-card-header flex items-center justify-between">
          <h6 className="font-bold text-gray-800 dark:text-gray-100">Daftar Transaksi Terhapus</h6>
          <div className="nex-card-actions">
            <button title="Refresh Data"><i className="fas fa-sync-alt"></i></button>
          </div>
        </div>
        {loading ? (
          <p className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">Memuat data trash...</p>
        ) : (
        <div className="mt-3 overflow-x-auto -mx-2 sm:mx-0">
          <table className="nex-table min-w-[650px] w-full">
            <thead>
              <tr>
                <th>Tgl Transaksi</th>
                <th>Dihapus Pada</th>
                <th>Deskripsi</th>
                <th>Kategori</th>
                <th>Wallet/Pocket</th>
                <th className="text-right">Jumlah</th>
                <th className="text-center">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filteredTransactions.map((transaction) => (
                <tr key={transaction.id}>
                  <td className="text-xs text-gray-500 dark:text-gray-400">{new Date(transaction.date).toLocaleDateString('id-ID')}</td>
                  <td className="text-xs text-gray-500 dark:text-gray-400">{new Date(transaction.deletedAt).toLocaleDateString('id-ID')}</td>
                  <td className="font-medium text-gray-800 dark:text-gray-100">{transaction.description || 'Transaksi'}</td>
                  <td><span className="nex-status-badge">{transaction.category?.name || '-'}</span></td>
                  <td className="text-xs text-gray-600 dark:text-gray-300">{transaction.wallet?.name || '-'} {transaction.pocket ? `(${transaction.pocket.name})` : ''}</td>
                  <td className={`text-right font-bold ${transaction.type === 'INCOME' ? 'text-[var(--theme-color-2)]' : 'text-[var(--theme-color-3)]'}`}>
                    {transaction.type === 'INCOME' ? '+' : '-'} {formatCurrency(Number(transaction.amount))}
                  </td>
                  <td className="text-center">
                    <button
                      onClick={() => handleRestore(transaction.id)}
                      disabled={busyId === transaction.id}
                      className="nex-btn-primary nex-btn-sm py-1 px-3 disabled:opacity-50"
                    >
                      {busyId === transaction.id ? <i className="fas fa-spinner fa-spin mr-1"></i> : <i className="fas fa-undo mr-1"></i>}Restore
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredTransactions.length === 0 && <p className="py-6 text-center text-xs sm:text-sm text-gray-500 dark:text-gray-400">Tidak ada transaksi terhapus yang ditemukan.</p>}
        </div>
        )}
      </div>
    </div>
  );
};

export default TrashPage;
