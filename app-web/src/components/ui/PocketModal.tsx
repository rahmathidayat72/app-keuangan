// app-web/src/components/ui/PocketModal.tsx
'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';

interface PocketModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
}

interface Member {
  id: string;
  name: string | null;
  email: string;
  role: string;
}

const PocketModal: React.FC<PocketModalProps> = ({ isOpen, onClose, onSaved }) => {
  const [members, setMembers] = useState<Member[]>([]);
  const [pocketName, setPocketName] = useState('');
  const [monthlyLimit, setMonthlyLimit] = useState('');
  const [userId, setUserId] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setError(null);
      fetch('/api/households/users')
        .then((r) => (r.ok ? r.json() : []))
        .then((data) => {
          setMembers(data);
          if (data.length > 0) setUserId(data[0].id);
        })
        .catch(() => setMembers([]));
    }
  }, [isOpen]);

  if (!isOpen || !mounted) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/pockets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: pocketName.trim(),
          limitAmount: Number(monthlyLimit),
          userId,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setPocketName('');
        setMonthlyLimit('');
        onSaved();
        onClose();
      } else {
        setError(data?.message || 'Gagal membuat kantong.');
      }
    } catch {
      setError('Terjadi kesalahan sistem.');
    } finally {
      setSaving(false);
    }
  };

  const modalContent = (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-md flex items-center justify-center z-[9999] p-4 transition-all duration-300">
      <div className="bg-white/95 backdrop-blur-xl rounded-2xl border border-white/60 shadow-2xl p-6 sm:p-7 w-full max-w-md relative transition-all animate-scaleIn">
        <div className="flex items-center justify-between border-b border-gray-100 pb-3 mb-5">
          <div className="flex items-center gap-2.5">
            <span className="h-9 w-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center text-sm font-bold shadow-xs">
              <i className="fas fa-wallet"></i>
            </span>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[var(--title-color)] leading-snug">Tambah Kantong Baru</h2>
              <p className="text-xs text-gray-500">Atur jatah limit anggaran untuk anggota keluarga</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="h-8 w-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-400 hover:text-gray-600 flex items-center justify-center transition-all"
          >
            <i className="fas fa-times text-xs"></i>
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-50/90 border border-red-200/80 text-red-700 text-xs font-semibold flex items-center gap-2">
            <i className="fas fa-exclamation-circle text-red-500 text-sm"></i>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="userId" className="block text-xs font-bold text-gray-700 mb-1.5">
              Anggota Keluarga
            </label>
            <select
              id="userId"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-gray-50/60 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-gray-800 outline-none focus:bg-white focus:border-[var(--theme-color)] focus:ring-2 focus:ring-blue-100 transition-all shadow-xs"
              required
            >
              <option value="">Pilih Anggota</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>{m.name || m.email}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="pocketName" className="block text-xs font-bold text-gray-700 mb-1.5">
              Nama Kantong
            </label>
            <input
              type="text"
              id="pocketName"
              value={pocketName}
              onChange={(e) => setPocketName(e.target.value)}
              placeholder="Contoh: Kantong Jajan, Kantong Bensin"
              className="w-full rounded-xl border border-gray-200 bg-gray-50/60 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-gray-800 outline-none focus:bg-white focus:border-[var(--theme-color)] focus:ring-2 focus:ring-blue-100 transition-all shadow-xs"
              required
            />
          </div>

          <div>
            <label htmlFor="monthlyLimit" className="block text-xs font-bold text-gray-700 mb-1.5">
              Limit Bulanan (IDR)
            </label>
            <input
              type="number"
              id="monthlyLimit"
              value={monthlyLimit}
              onChange={(e) => setMonthlyLimit(e.target.value)}
              placeholder="Contoh: 500000"
              className="w-full rounded-xl border border-gray-200 bg-gray-50/60 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-gray-800 outline-none focus:bg-white focus:border-[var(--theme-color)] focus:ring-2 focus:ring-blue-100 transition-all shadow-xs"
              required
            />
          </div>

          <div className="flex justify-end items-center gap-2.5 pt-3 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold text-gray-600 hover:text-gray-800 hover:bg-gray-100 transition-all active:scale-95"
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
                'Simpan Kantong'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};

export default PocketModal;
