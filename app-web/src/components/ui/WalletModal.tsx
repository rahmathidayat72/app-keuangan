// app-web/src/components/ui/WalletModal.tsx
'use client';

import React, { useState } from 'react';
import { createPortal } from 'react-dom';

interface WalletModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  wallet?: { id: string; name: string; balance: number | string } | null;
}

const WalletModal: React.FC<WalletModalProps> = ({ isOpen, onClose, onSaved, wallet }) => {
  const [walletName, setWalletName] = useState(wallet?.name || '');
  const [balance, setBalance] = useState(wallet ? String(Number(wallet.balance) || 0) : '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(wallet ? `/api/wallets/${wallet.id}` : '/api/wallets', {
        method: wallet ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: walletName.trim(),
          ...(wallet ? { balance: Number(balance) } : { balance: balance !== '' ? Number(balance) : 0 }),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        onSaved();
        onClose();
      } else {
        setError(data?.message || (wallet ? 'Gagal memperbarui rekening.' : 'Gagal membuat rekening.'));
      }
    } catch {
      setError('Terjadi kesalahan sistem.');
    } finally {
      setSaving(false);
    }
  };

  const modalContent = (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-md flex items-center justify-center z-[9999] p-4 transition-all duration-300">
      <div className="bg-white/95 dark:bg-[#131c2e]/95 backdrop-blur-xl rounded-2xl border border-white/60 dark:border-gray-700 shadow-2xl p-6 sm:p-7 w-full max-w-md relative transition-all animate-scaleIn">
        <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-700 pb-3 mb-5">
          <div className="flex items-center gap-2.5">
            <span className="h-9 w-9 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center text-sm font-bold shadow-xs">
              <i className="fas fa-credit-card"></i>
            </span>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[var(--title-color)] leading-snug">
                {wallet ? 'Edit Rekening' : 'Tambah Rekening Baru'}
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {wallet ? 'Perbarui nama atau saldo rekening' : 'Daftarkan sumber dana / rekening keluarga'}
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
          <div>
            <label htmlFor="walletName" className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
              Nama Rekening / Wallet
            </label>
            <input
              type="text"
              id="walletName"
              value={walletName}
              onChange={(e) => setWalletName(e.target.value)}
              placeholder="Contoh: BCA Utama, Cash / Dompet, Bank Mandiri"
              className="w-full rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50/60 dark:bg-[#0d1526] px-3.5 py-2.5 text-xs sm:text-sm font-medium text-gray-800 dark:text-gray-200 outline-none focus:bg-white dark:focus:bg-[#0d1526] focus:border-[var(--theme-color)] focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-500/30 transition-all shadow-xs"
              required
            />
          </div>

          <div>
            <label htmlFor="walletBalance" className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
              Saldo {wallet ? 'Saat Ini' : 'Awal'} (IDR)
            </label>
            <input
              type="number"
              id="walletBalance"
              value={balance}
              onChange={(e) => setBalance(e.target.value)}
              placeholder="Contoh: 500000"
              className="w-full rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50/60 dark:bg-[#0d1526] px-3.5 py-2.5 text-xs sm:text-sm font-medium text-gray-800 dark:text-gray-200 outline-none focus:bg-white dark:focus:bg-[#0d1526] focus:border-[var(--theme-color)] focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-500/30 transition-all shadow-xs"
              required
            />
            <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-1">
              {wallet
                ? 'Saldo akan diperbarui mengikuti nilai yang diisi di atas.'
                : 'Saldo awal ditambahkan ke total kas keluarga saat rekening dibuat.'}
            </p>
          </div>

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
                  Menyimpan...
                </>
              ) : (
                wallet ? 'Simpan Perubahan' : 'Simpan Rekening'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};

export default WalletModal;