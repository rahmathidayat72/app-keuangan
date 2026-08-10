// app-web/src/app/dashboard/wallets/page.tsx
'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useRole } from '@/context/RoleContext';
import WalletModal from '@/components/ui/WalletModal';
import ExportModal from '@/components/ui/ExportModal';

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(value);

interface WalletData {
  id: string;
  name: string;
  balance: number | string;
}

interface Tx {
  id: string;
  date: string;
  amount: number | string;
  type: 'INCOME' | 'EXPENSE';
  description?: string | null;
  category?: { id: string; name: string; type: string } | null;
  wallet?: { id: string; name: string } | null;
  pocket?: { id: string; name: string } | null;
}

const WALLET_ACCENTS = [
  { icon: 'fas fa-building-columns', color: '#6366f1', bg: 'rgba(99,102,241,0.14)' },
  { icon: 'fas fa-money-bill-wave', color: '#10b981', bg: 'rgba(16,185,129,0.14)' },
  { icon: 'fas fa-wallet', color: '#f59e0b', bg: 'rgba(245,158,11,0.14)' },
  { icon: 'fas fa-piggy-bank', color: '#ec4899', bg: 'rgba(236,72,153,0.14)' },
  { icon: 'fas fa-coins', color: '#06b6d4', bg: 'rgba(6,182,212,0.14)' },
  { icon: 'fas fa-credit-card', color: '#8b5cf6', bg: 'rgba(139,92,246,0.14)' },
];

const WalletPage = () => {
  const { currentRole } = useRole();
  const isAdmin = currentRole === 'ADMIN' || currentRole === 'SUPER_ADMIN';

  const [wallets, setWallets] = useState<WalletData[]>([]);
  const [transactions, setTransactions] = useState<Tx[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedWalletId, setSelectedWalletId] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<'ALL' | 'INCOME' | 'EXPENSE'>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<WalletData | null>(null);
  const [deleteBusyId, setDeleteBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [exportOpen, setExportOpen] = useState(false);

  const loadData = useCallback(() => {
    Promise.all([
      fetch('/api/wallets').then((r) => (r.ok ? r.json() : [])),
      fetch('/api/transactions').then((r) => (r.ok ? r.json() : [])),
    ])
      .then(([w, t]) => {
        setWallets(w);
        setTransactions(t);
        setSelectedWalletId((prev) => (w.length > 0 && (!prev || !w.some((wt: WalletData) => wt.id === prev)) ? w[0].id : prev));
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectedWallet = wallets.find((w) => w.id === selectedWalletId) || null;
  const walletTx = selectedWallet ? transactions.filter((t) => t.wallet?.id === selectedWallet.id) : [];
  const filteredTx = walletTx.filter((t) => filterType === 'ALL' || t.type === filterType);

  const totalBalance = wallets.reduce((a, w) => a + Number(w.balance), 0);
  const totalIncome = transactions.filter((t) => t.type === 'INCOME').reduce((a, t) => a + Number(t.amount), 0);
  const totalExpense = transactions.filter((t) => t.type === 'EXPENSE').reduce((a, t) => a + Number(t.amount), 0);
  const selectedIncome = walletTx.filter((t) => t.type === 'INCOME').reduce((a, t) => a + Number(t.amount), 0);
  const selectedExpense = walletTx.filter((t) => t.type === 'EXPENSE').reduce((a, t) => a + Number(t.amount), 0);

  const walletStats = (id: string) => {
    const tx = transactions.filter((t) => t.wallet?.id === id);
    return {
      income: tx.filter((t) => t.type === 'INCOME').reduce((a, t) => a + Number(t.amount), 0),
      expense: tx.filter((t) => t.type === 'EXPENSE').reduce((a, t) => a + Number(t.amount), 0),
    };
  };

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Hapus rekening "${name}"? Data transaksi terkait tetap tersimpan (soft delete).`)) return;
    setDeleteBusyId(id);
    setMessage(null);
    try {
      const res = await fetch(`/api/wallets/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (res.ok) {
        setMessage({ ok: true, text: `Rekening "${name}" berhasil dihapus.` });
        if (selectedWalletId === id) setSelectedWalletId(null);
        loadData();
      } else {
        setMessage({ ok: false, text: data?.message || 'Gagal menghapus rekening.' });
      }
    } catch {
      setMessage({ ok: false, text: 'Terjadi kesalahan sistem saat menghapus rekening.' });
    } finally {
      setDeleteBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {loading && (
        <div className="flex items-center justify-center py-16">
          <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
          <span className="ml-3 text-sm font-semibold text-gray-500 dark:text-gray-400">Memuat rekening...</span>
        </div>
      )}
      {!loading && (
        <>
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-200/60 dark:border-gray-700/60 pb-4">
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--theme-color)]">
                Sumber &amp; Kas Keluarga
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--title-color)] tracking-tight">
                Wallet &amp; Rekening
              </h2>
              <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                Pantau saldo tiap rekening dan identifikasi sumber dana masuk &amp; keluar, termasuk alokasi kantong.
              </p>
            </div>
            {isAdmin && (
              <div className="shrink-0">
                <button
                  onClick={() => setExportOpen(true)}
                  className="nex-btn-primary w-full sm:w-auto text-xs sm:text-sm py-2.5 px-4 mr-2"
                >
                  <i className="fas fa-file-excel mr-2"></i>Export .xlsx
                </button>
                <button
                  onClick={() => {
                    setEditingWallet(null);
                    setModalOpen(true);
                  }}
                  className="nex-btn-success w-full sm:w-auto text-xs sm:text-sm py-2.5 px-4"
                >
                  <i className="fas fa-plus mr-2"></i>Tambah Rekening
                </button>
              </div>
            )}
          </div>

          {/* Message */}
          {message && (
            <div
              className={`p-3.5 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 ${
                message.ok
                  ? 'bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
                  : 'bg-red-50/90 dark:bg-red-500/10 border border-red-200/80 dark:border-red-500/30 text-red-700 dark:text-red-400'
              }`}
            >
              <i className={`fas ${message.ok ? 'fa-check-circle' : 'fa-exclamation-circle'}`}></i>
              <span>{message.text}</span>
            </div>
          )}

          {/* Summary Cards */}
          <div className="nex-stat-grid">
            <div className="nex-card nex-pocket-card">
              <div>
                <h6>Total Saldo</h6>
                <div className="amount text-[var(--theme-color)] mt-1">{formatCurrency(totalBalance)}</div>
              </div>
            </div>
            <div className="nex-card nex-pocket-card">
              <div>
                <h6>Total Dana Masuk</h6>
                <div className="amount text-[var(--theme-color-2)] mt-1">{formatCurrency(totalIncome)}</div>
              </div>
            </div>
            <div className="nex-card nex-pocket-card">
              <div>
                <h6>Total Dana Keluar</h6>
                <div className="amount text-[var(--theme-color-3)] mt-1">{formatCurrency(totalExpense)}</div>
              </div>
            </div>
          </div>

          {/* Wallet List */}
          {wallets.length === 0 ? (
            <div className="nex-card text-center py-10 text-gray-500 dark:text-gray-400">
              <i className="fas fa-credit-card text-3xl mb-2 text-gray-300 dark:text-gray-600"></i>
              <p className="text-sm">Belum ada rekening. Klik <strong>Tambah Rekening</strong> (Admin) untuk mendaftarkan sumber dana keluarga.</p>
            </div>
          ) : (
            <div className="nex-card-grid three">
              {wallets.map((wallet, index) => {
                const accent = WALLET_ACCENTS[index % WALLET_ACCENTS.length];
                const stats = walletStats(wallet.id);
                const isSelected = selectedWalletId === wallet.id;
                return (
                  <div
                    key={wallet.id}
                    onClick={() => setSelectedWalletId(wallet.id)}
                    className={`nex-card nex-pocket-card w-full cursor-pointer transition-all ${
                      isSelected ? 'ring-2 ring-[var(--theme-color)] border-[var(--theme-color)]' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <span
                        className="h-11 w-11 rounded-xl flex items-center justify-center text-base shadow-xs"
                        style={{ backgroundColor: accent.bg, color: accent.color }}
                      >
                        <i className={accent.icon}></i>
                      </span>
                      {isAdmin && (
                        <div className="flex gap-2 items-center" onClick={(e) => e.stopPropagation()}>
                          <button
                            className="text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                            title="Edit rekening"
                            onClick={() => {
                              setEditingWallet(wallet);
                              setModalOpen(true);
                            }}
                          >
                            <i className="fas fa-edit"></i>
                          </button>
                          <button
                            className="text-gray-400 hover:text-red-500 dark:hover:text-red-400 transition-colors disabled:opacity-40"
                            title="Hapus rekening"
                            disabled={deleteBusyId === wallet.id}
                            onClick={() => handleDelete(wallet.id, wallet.name)}
                          >
                            <i className={`fas ${deleteBusyId === wallet.id ? 'fa-spinner fa-spin' : 'fa-trash'}`}></i>
                          </button>
                        </div>
                      )}
                    </div>
                    <h6 className="font-bold text-gray-800 dark:text-gray-100 line-clamp-1">{wallet.name}</h6>
                    <div className="amount font-bold text-gray-900 dark:text-gray-100 my-2 leading-tight">
                      {formatCurrency(Number(wallet.balance))}
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-gray-500 dark:text-gray-400">
                      <span className="inline-flex items-center gap-1">
                        <i className="fas fa-arrow-down text-[var(--theme-color-2)] text-[9px]"></i> {formatCurrency(stats.income)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <i className="fas fa-arrow-up text-[var(--theme-color-3)] text-[9px]"></i> {formatCurrency(stats.expense)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Transaction History per Wallet */}
          {selectedWallet && (
            <div className="nex-card">
              <div className="nex-card-header flex flex-col sm:flex-row sm:items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2 min-w-0">
                  <i className="fas fa-receipt text-[var(--theme-color)]"></i>
                  <h6 className="text-gray-800 dark:text-gray-100 truncate">{selectedWallet.name} — Riwayat Transaksi</h6>
                </div>
                <div className="flex items-center gap-1 p-1 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-700/40 shrink-0">
                  {(['ALL', 'INCOME', 'EXPENSE'] as const).map((ft) => (
                    <button
                      key={ft}
                      type="button"
                      onClick={() => setFilterType(ft)}
                      className={`px-3 py-1.5 text-[11px] font-bold rounded-lg transition-all ${
                        filterType === ft
                          ? 'bg-white dark:bg-[#131c2e] text-[var(--theme-color)] shadow-sm'
                          : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
                      }`}
                    >
                      {ft === 'ALL' ? 'Semua' : ft === 'INCOME' ? 'Masuk' : 'Keluar'}
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-3 overflow-x-auto -mx-2 sm:mx-0">
                <table className="nex-table min-w-[640px] w-full">
                  <thead>
                    <tr>
                      <th>Tanggal</th>
                      <th>Deskripsi</th>
                      <th>Kategori</th>
                      <th>Kantong</th>
                      <th className="text-right">Jumlah</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTx.map((transaction) => (
                      <tr key={transaction.id}>
                        <td className="text-xs text-gray-500 dark:text-gray-400">{new Date(transaction.date).toLocaleDateString('id-ID')}</td>
                        <td className="font-medium text-gray-800 dark:text-gray-100">{transaction.description || 'Transaksi'}</td>
                        <td>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-gray-100 dark:bg-gray-700/60 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-600">
                            {transaction.category?.name || '-'}
                          </span>
                        </td>
                        <td>
                          {transaction.pocket ? (
                            <span className="inline-flex items-center gap-1 text-xs text-gray-600 dark:text-gray-300 font-semibold">
                              <i className="fas fa-wallet text-gray-400 dark:text-gray-500 text-[10px]"></i>
                              {transaction.pocket.name}
                            </span>
                          ) : (
                            <span className="text-xs text-gray-400 dark:text-gray-500">-</span>
                          )}
                        </td>
                        <td
                          className={`text-right font-bold text-sm ${
                            transaction.type === 'INCOME' ? 'text-[var(--theme-color-2)]' : 'text-[var(--theme-color-3)]'
                          }`}
                        >
                          {transaction.type === 'INCOME' ? '+' : '-'} {formatCurrency(Number(transaction.amount))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {filteredTx.length === 0 ? (
                  <p className="py-6 text-center text-xs sm:text-sm text-gray-500 dark:text-gray-400">
                    Tidak ada transaksi {filterType === 'ALL' ? '' : filterType === 'INCOME' ? 'masuk' : 'keluar'} pada rekening ini.
                  </p>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-700 mt-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-gray-600 dark:text-gray-300 font-semibold">
                      <i className="fas fa-arrow-down text-[var(--theme-color-2)] text-[10px]"></i> Masuk: {formatCurrency(selectedIncome)}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-gray-600 dark:text-gray-300 font-semibold">
                      <i className="fas fa-arrow-up text-[var(--theme-color-3)] text-[10px]"></i> Keluar: {formatCurrency(selectedExpense)}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-gray-700 dark:text-gray-200 font-bold">
                      <i className="fas fa-calculator text-[var(--theme-color)] text-[10px]"></i> Selisih: {formatCurrency(selectedIncome - selectedExpense)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      <WalletModal
        key={editingWallet ? editingWallet.id : 'new'}
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={() => {
          setEditingWallet(null);
          loadData();
        }}
        wallet={editingWallet}
      />
      <ExportModal isOpen={exportOpen} onClose={() => setExportOpen(false)} />
    </div>
  );
};

export default WalletPage;