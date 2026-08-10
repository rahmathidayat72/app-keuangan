// app-web/src/app/dashboard/categories/page.tsx
'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useRole } from '@/context/RoleContext';
import CategoryModal from '@/components/ui/CategoryModal';

interface Category {
  id: string;
  name: string;
  type: 'INCOME' | 'EXPENSE';
}

const CategoriesPage = () => {
  const { currentRole } = useRole();
  const isAdmin = currentRole === 'ADMIN' || currentRole === 'SUPER_ADMIN';

  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState<'ALL' | 'INCOME' | 'EXPENSE'>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [deleteBusyId, setDeleteBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const loadCategories = useCallback(() => {
    fetch('/api/categories')
      .then((r) => (r.ok ? r.json() : []))
      .then(setCategories)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const filteredCategories = categories.filter((c) => filterType === 'ALL' || c.type === filterType);
  const expenseCount = categories.filter((c) => c.type === 'EXPENSE').length;
  const incomeCount = categories.filter((c) => c.type === 'INCOME').length;

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Hapus kategori "${name}"? Transaksi dengan kategori ini tetap tersimpan (soft delete).`)) return;
    setDeleteBusyId(id);
    setMessage(null);
    try {
      const res = await fetch(`/api/categories/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (res.ok) {
        setMessage({ ok: true, text: `Kategori "${name}" berhasil dihapus.` });
        loadCategories();
      } else {
        setMessage({ ok: false, text: data?.message || 'Gagal menghapus kategori.' });
      }
    } catch {
      setMessage({ ok: false, text: 'Terjadi kesalahan sistem saat menghapus kategori.' });
    } finally {
      setDeleteBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {loading && (
        <div className="flex items-center justify-center py-16">
          <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
          <span className="ml-3 text-sm font-semibold text-gray-500 dark:text-gray-400">Memuat kategori...</span>
        </div>
      )}
      {!loading && (
        <>
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-200/60 dark:border-gray-700/60 pb-4">
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--theme-color)]">
                Transaction Grouping
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--title-color)] tracking-tight">
                Kategori Transaksi
              </h2>
              <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                Kelompokkan pemasukan &amp; pengeluaran keluarga agar laporan dan grafik lebih jelas.
              </p>
            </div>
            {isAdmin && (
              <div className="shrink-0">
                <button
                  onClick={() => {
                    setEditingCategory(null);
                    setModalOpen(true);
                  }}
                  className="nex-btn-success w-full sm:w-auto text-xs sm:text-sm py-2.5 px-4"
                >
                  <i className="fas fa-plus mr-2"></i>Tambah Kategori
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

          {/* Summary */}
          <div className="nex-stat-grid">
            <div className="nex-card nex-pocket-card">
              <div>
                <h6>Total Kategori</h6>
                <div className="amount text-[var(--theme-color)] mt-1">{categories.length}</div>
              </div>
            </div>
            <div className="nex-card nex-pocket-card">
              <div>
                <h6>Kategori Pengeluaran</h6>
                <div className="amount text-[var(--theme-color-3)] mt-1">{expenseCount}</div>
              </div>
            </div>
            <div className="nex-card nex-pocket-card">
              <div>
                <h6>Kategori Pemasukan</h6>
                <div className="amount text-[var(--theme-color-2)] mt-1">{incomeCount}</div>
              </div>
            </div>
          </div>

          {/* Filter tabs */}
          <div className="flex items-center gap-1 p-1 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-700/40 w-fit">
            {(['ALL', 'EXPENSE', 'INCOME'] as const).map((ft) => (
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
                {ft === 'ALL' ? `Semua (${categories.length})` : ft === 'EXPENSE' ? `Pengeluaran (${expenseCount})` : `Pemasukan (${incomeCount})`}
              </button>
            ))}
          </div>

          {/* Category list */}
          {filteredCategories.length === 0 ? (
            <div className="nex-card text-center py-10 text-gray-500 dark:text-gray-400">
              <i className="fas fa-tags text-3xl mb-2 text-gray-300 dark:text-gray-600"></i>
              <p className="text-sm">Belum ada kategori. Klik <strong>Tambah Kategori</strong> (Admin) untuk membuat.</p>
            </div>
          ) : (
            <div className="nex-card">
              <div className="mt-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredCategories.map((cat) => (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/60 dark:bg-gray-700/30 px-3.5 py-3 transition-all hover:border-[var(--theme-color)]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`h-9 w-9 rounded-xl flex items-center justify-center text-sm shadow-xs shrink-0 ${
                          cat.type === 'EXPENSE'
                            ? 'bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400'
                            : 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        <i className={`fas ${cat.type === 'EXPENSE' ? 'fa-arrow-up' : 'fa-arrow-down'}`}></i>
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-gray-800 dark:text-gray-100 truncate">{cat.name}</p>
                        <span
                          className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                            cat.type === 'EXPENSE'
                              ? 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400'
                              : 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {cat.type === 'EXPENSE' ? 'PENGELUARAN' : 'PEMASUKAN'}
                        </span>
                      </div>
                    </div>
                    {isAdmin && (
                      <div className="flex gap-2 items-center shrink-0">
                        <button
                          className="text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                          title="Edit kategori"
                          onClick={() => {
                            setEditingCategory(cat);
                            setModalOpen(true);
                          }}
                        >
                          <i className="fas fa-edit"></i>
                        </button>
                        <button
                          className="text-gray-400 hover:text-red-500 dark:hover:text-red-400 transition-colors disabled:opacity-40"
                          title="Hapus kategori"
                          disabled={deleteBusyId === cat.id}
                          onClick={() => handleDelete(cat.id, cat.name)}
                        >
                          <i className={`fas ${deleteBusyId === cat.id ? 'fa-spinner fa-spin' : 'fa-trash'}`}></i>
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      <CategoryModal
        key={editingCategory ? editingCategory.id : 'new'}
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={() => {
          setEditingCategory(null);
          loadCategories();
        }}
        category={editingCategory}
      />
    </div>
  );
};

export default CategoriesPage;