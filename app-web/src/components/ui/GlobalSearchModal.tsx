// app-web/src/components/ui/GlobalSearchModal.tsx
'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';

interface SearchResult {
  type: 'transaksi' | 'kantong' | 'wallet';
  id: string;
  label: string;
  sub: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
}

const GlobalSearchModal: React.FC<Props> = ({ open, onClose }) => {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setResults([]);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const q = query.trim();
    if (!q) {
      setResults([]);
      return;
    }

    const controller = new AbortController();
    setLoading(true);

    async function search() {
      try {
        const [txRes, pocketRes, walletRes] = await Promise.all([
          fetch('/api/transactions', { signal: controller.signal }),
          fetch('/api/pockets', { signal: controller.signal }),
          fetch('/api/wallets', { signal: controller.signal }),
        ]);

        const tx: Array<{ id: string; description?: string | null; amount: number; category?: { name: string } }> = txRes.ok ? await txRes.json() : [];
        const pocketData = pocketRes.ok ? await pocketRes.json() : [];
        const pockets: Array<{ id: string; name: string; user?: { name?: string | null } }> = Array.isArray(pocketData) ? pocketData : pocketData?.pockets || [];
        const wallets: Array<{ id: string; name: string }> = walletRes.ok ? await walletRes.json() : [];

        const lower = q.toLowerCase();
        const fmt = (n: number) =>
          new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);

        const txResults: SearchResult[] = tx
          .filter((t) => (t.description?.toLowerCase() || '').includes(lower) || String(t.amount).includes(lower))
          .slice(0, 6)
          .map((t) => ({
            type: 'transaksi' as const,
            id: t.id,
            label: t.description || 'Transaksi',
            sub: `${t.category?.name || 'Tanpa kategori'} · ${fmt(Number(t.amount))}`,
          }));

        const pocketResults: SearchResult[] = pockets
          .filter((p) => p.name.toLowerCase().includes(lower))
          .slice(0, 4)
          .map((p) => ({
            type: 'kantong' as const,
            id: p.id,
            label: p.name,
            sub: `Kantong · ${p.user?.name || 'Anggota'}`,
          }));

        const walletResults: SearchResult[] = wallets
          .filter((w) => w.name.toLowerCase().includes(lower))
          .slice(0, 4)
          .map((w) => ({
            type: 'wallet' as const,
            id: w.id,
            label: w.name,
            sub: 'Dompet',
          }));

        setResults([...txResults, ...pocketResults, ...walletResults].slice(0, 12));
      } catch (e) {
        if ((e as Error).name !== 'AbortError') setResults([]);
      } finally {
        setLoading(false);
      }
    }

    const t = setTimeout(search, 250);
    return () => {
      clearTimeout(t);
      controller.abort();
    };
  }, [query, open]);

  const handleSelect = (r: SearchResult) => {
    onClose();
    if (r.type === 'transaksi') router.push('/dashboard');
    if (r.type === 'kantong') router.push('/dashboard/pockets');
    if (r.type === 'wallet') router.push('/dashboard');
  };

  if (!open || !mounted) return null;

  const modalContent = (
    <div className="fixed inset-0 z-[9999] flex items-start justify-center pt-[12vh] px-4">
      <div className="fixed inset-0 bg-black/30 backdrop-blur-md transition-all" onClick={onClose}></div>
      <div className="relative w-full max-w-lg rounded-2xl border border-white/60 dark:border-gray-700 bg-white/95 dark:bg-[#131c2e]/95 backdrop-blur-xl shadow-2xl overflow-hidden animate-scaleIn">
        <div className="flex items-center gap-3 border-b border-gray-100 dark:border-gray-700 px-4 py-3.5">
          <i className="fas fa-search text-gray-400 dark:text-gray-500 text-sm"></i>
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari transaksi, kantong, wallet..."
            className="flex-1 bg-transparent outline-none text-xs sm:text-sm font-semibold text-gray-800 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500"
          />
          <kbd className="nex-kbd">ESC</kbd>
        </div>

        <div className="max-h-[50vh] overflow-y-auto p-2">
          {loading && <p className="px-3 py-4 text-center text-xs text-gray-400 dark:text-gray-500">Mencari...</p>}
          {!loading && query.trim() && results.length === 0 && (
            <p className="px-3 py-6 text-center text-xs text-gray-400 dark:text-gray-500">Tidak ada hasil untuk &quot;{query}&quot;</p>
          )}
          {!query.trim() && (
            <p className="px-3 py-6 text-center text-xs text-gray-400 dark:text-gray-500">Ketik untuk mulai mencari...</p>
          )}
          {results.map((r, i) => (
            <button
              key={`${r.type}-${r.id}-${i}`}
              type="button"
              onClick={() => handleSelect(r)}
              className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-gray-50/80 dark:hover:bg-gray-700/40 transition-colors"
            >
              <span
                className={`h-8 w-8 shrink-0 rounded-xl flex items-center justify-center text-xs shadow-xs ${
                  r.type === 'transaksi'
                    ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400'
                    : r.type === 'kantong'
                    ? 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400'
                    : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400'
                }`}
              >
                <i className={`fas ${r.type === 'transaksi' ? 'fa-receipt' : r.type === 'kantong' ? 'fa-wallet' : 'fa-credit-card'} text-xs`}></i>
              </span>
              <span className="min-w-0">
                <span className="block text-xs sm:text-sm font-bold text-gray-800 dark:text-gray-100 truncate">{r.label}</span>
                <span className="block text-[11px] text-gray-500 dark:text-gray-400 truncate">{r.sub}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};

export default GlobalSearchModal;
