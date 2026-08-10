// app-web/src/components/ui/RestoreModal.tsx
'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';

interface RestoreModalProps {
  isOpen: boolean;
  onClose: () => void;
  transactionId: string | null;
  onConfirmRestore: (id: string) => void;
  potentialConflict?: string;
}

const RestoreModal: React.FC<RestoreModalProps> = ({
  isOpen,
  onClose,
  transactionId,
  onConfirmRestore,
  potentialConflict,
}) => {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!isOpen || !mounted) return null;

  const handleConfirm = () => {
    if (transactionId) {
      onConfirmRestore(transactionId);
    }
    onClose();
  };

  const modalContent = (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-md flex items-center justify-center z-[9999] p-4 transition-all duration-300">
      <div className="bg-white/95 dark:bg-[#131c2e]/95 backdrop-blur-xl rounded-2xl border border-white/60 dark:border-gray-700 shadow-2xl p-6 sm:p-7 w-full max-w-md relative transition-all animate-scaleIn">
        <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-700 pb-3 mb-4">
          <div className="flex items-center gap-2.5">
            <span className="h-9 w-9 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-[var(--theme-color)] flex items-center justify-center text-sm font-bold shadow-xs">
              <i className="fas fa-undo"></i>
            </span>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[var(--title-color)] leading-snug">Pemulihan Transaksi</h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">Kembalikan data terhapus ke dasbor</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="h-8 w-8 rounded-full bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 flex items-center justify-center transition-all"
          >
            <i className="fas fa-times text-xs"></i>
          </button>
        </div>

        <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300 mb-4">
          Anda yakin ingin memulihkan transaksi dengan ID: <span className="font-mono font-bold text-gray-800 dark:text-gray-100">{transactionId}</span>?
        </p>

        {potentialConflict && (
          <div className="bg-red-50/90 dark:bg-red-500/10 border border-red-200/80 dark:border-red-500/30 text-red-700 dark:text-red-400 p-3.5 rounded-xl mb-4 text-xs font-semibold flex items-start gap-2" role="alert">
            <i className="fas fa-exclamation-triangle text-red-500 text-sm shrink-0 mt-0.5"></i>
            <div>
              <p className="font-bold">Potensi Konflik:</p>
              <p className="font-normal mt-0.5">{potentialConflict}</p>
            </div>
          </div>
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
            type="button"
            onClick={handleConfirm}
            className="nex-btn-primary rounded-xl text-xs sm:text-sm py-2.5 px-5 active:scale-95 shadow-sm"
          >
            Pulihkan Data
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};

export default RestoreModal;
