// app-web/src/components/ui/ExportModal.tsx
'use client';

import React, { useState } from 'react';
import { createPortal } from 'react-dom';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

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

const ExportModal: React.FC<ExportModalProps> = ({ isOpen, onClose }) => {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const years = Array.from({ length: 5 }, (_, i) => now.getFullYear() - 4 + i);

  if (!isOpen) return null;

  const handleExport = async (e: React.FormEvent) => {
    e.preventDefault();
    setExporting(true);
    setError(null);
    try {
      const url = `/api/reports/export?month=${month}&year=${year}`;
      const res = await fetch(url);
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.message || 'Gagal mengekspor laporan.');
      }
      const blob = await res.blob();
      const disposition = res.headers.get('Content-Disposition') || '';
      const match = disposition.match(/filename="([^"]+)"/);
      const filename = match?.[1] ? decodeURIComponent(match[1]) : `Laporan_Keuangan_${month}_${year}.xlsx`;

      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      URL.revokeObjectURL(link.href);
      link.remove();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan sistem.');
    } finally {
      setExporting(false);
    }
  };

  const modalContent = (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-md flex items-center justify-center z-[9999] p-4 transition-all duration-300">
      <div className="bg-white/95 dark:bg-[#131c2e]/95 backdrop-blur-xl rounded-2xl border border-white/60 dark:border-gray-700 shadow-2xl p-6 sm:p-7 w-full max-w-md relative transition-all animate-scaleIn">
        <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-700 pb-3 mb-5">
          <div className="flex items-center gap-2.5">
            <span className="h-9 w-9 rounded-xl bg-green-50 dark:bg-green-500/15 text-green-600 dark:text-green-400 flex items-center justify-center text-sm font-bold shadow-xs">
              <i className="fas fa-file-excel"></i>
            </span>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[var(--title-color)] leading-snug">Export Laporan Keuangan</h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">Unduh data keuangan bulanan ke file Excel (.xlsx)</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="h-8 w-8 rounded-full bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-400 dark:text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 flex items-center justify-center transition-all"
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

        <form onSubmit={handleExport} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="exportMonth" className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                Bulan
              </label>
              <select
                id="exportMonth"
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                className="w-full rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50/60 dark:bg-[#0d1526] px-3.5 py-2.5 text-xs sm:text-sm font-medium text-gray-800 dark:text-gray-200 outline-none focus:bg-white dark:focus:bg-[#0d1526] focus:border-[var(--theme-color)] focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-500/30 transition-all shadow-xs"
              >
                {MONTHS.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="exportYear" className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                Tahun
              </label>
              <select
                id="exportYear"
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="w-full rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50/60 dark:bg-[#0d1526] px-3.5 py-2.5 text-xs sm:text-sm font-medium text-gray-800 dark:text-gray-200 outline-none focus:bg-white dark:focus:bg-[#0d1526] focus:border-[var(--theme-color)] focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-500/30 transition-all shadow-xs"
              >
                {years.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>
          </div>

          <p className="text-[11px] text-gray-400 dark:text-gray-500 leading-relaxed">
            File berisi 3 sheet: <b>Ringkasan</b> (pemasukan, pengeluaran, saldo wallet & kantong), <b>Transaksi</b> (detail semua transaksi periode terpilih), dan <b>Rekap Kantong</b> (limit vs terpakai).
          </p>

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
              disabled={exporting}
              className="nex-btn-success rounded-xl text-xs sm:text-sm py-2.5 px-5 disabled:opacity-50 active:scale-95 shadow-sm"
            >
              {exporting ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin mr-1.5 inline-block"></span>
                  Mengekspor...
                </>
              ) : (
                <>
                  <i className="fas fa-download mr-1.5"></i>Export .xlsx
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};

export default ExportModal;
