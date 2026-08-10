// app-web/src/app/dashboard/page.tsx
'use client';

import React, { useEffect, useState } from 'react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell,
} from 'recharts';
import { useRole } from '@/context/RoleContext';
import { useTheme } from '@/context/ThemeContext';
import ExportModal from '@/components/ui/ExportModal';

interface Tx {
  id: string;
  date: string;
  amount: number | string;
  type: 'INCOME' | 'EXPENSE';
  description?: string | null;
  category?: { id: string; name: string; type: string };
  wallet?: { id: string; name: string };
  pocket?: { id: string; name: string } | null;
}

interface TrendMeta { pct: number; up: boolean; good: boolean }

const TrendBadge = ({ trend }: { trend: TrendMeta | null }) => {
  if (!trend) {
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', fontWeight: 700, color: '#94a3b8', marginTop: '8px' }}>
        Data baru bulan ini
      </span>
    );
  }
  const sign = trend.pct >= 0 ? '+' : '';
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', fontWeight: 700,
      color: trend.good ? '#10b981' : '#ef4444', marginTop: '8px',
    }}>
      <i className={`fas ${trend.up ? 'fa-arrow-trend-up' : 'fa-arrow-trend-down'}`} style={{ fontSize: '10px' }}></i>
      {sign}{trend.pct.toFixed(1)}% dari bulan lalu
    </span>
  );
};

const CATEGORY_COLORS: Record<string, string> = {
  Makanan: '#f59e0b',
  Transportasi: '#818cf8',
  Belanja: '#f472b6',
  Kesehatan: '#fb7185',
  Gaji: '#2de2a4',
  Refund: '#22d3ee',
  Hiburan: '#a78bfa',
  Pendidikan: '#34d399',
  Tagihan: '#60a5fa',
  Lainnya: '#94a3b8',
};

// Premium fallback palette for unknown categories
const PREMIUM_PALETTE = [
  '#818cf8', '#f472b6', '#2de2a4', '#f59e0b',
  '#22d3ee', '#a78bfa', '#fb7185', '#34d399',
  '#60a5fa', '#fbbf24',
];
const getCategoryColor = (name: string, index: number) =>
  CATEGORY_COLORS[name] ?? PREMIUM_PALETTE[index % PREMIUM_PALETTE.length];

const formatCurrency = (value: number | undefined) => {
  if (value === undefined || value === null) return '';
  let numericValue: number;
  if (typeof value === 'number') numericValue = value;
  else return '';
  if (!isNaN(numericValue)) {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(numericValue);
  }
  return '';
};

const formatYAxisTick = (value: number) => {
  if (value >= 1_000_000) return `${(value / 1_000_000).toLocaleString('id-ID')}Jt`;
  if (value >= 1_000) return `${(value / 1_000).toLocaleString('id-ID')}rb`;
  return value.toString();
};

const CustomTooltip = ({ active, payload, label, currencyFormatter }: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number; color?: string; fill?: string; payload?: { name?: string; value?: number; color?: string; fill?: string } }>;
  label?: string;
  currencyFormatter: (value: number | undefined) => string;
}) => {
  if (active && payload && payload.length) {
    return (
      <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white/95 dark:bg-[#131c2e]/95 px-3 py-2 shadow-lg backdrop-blur-xs text-xs z-50 pointer-events-none">
        {label && <p className="font-bold text-gray-800 dark:text-gray-100 mb-1">{label}</p>}
        {payload.map((entry, idx) => {
          const name = entry.name || entry.payload?.name || '';
          const value = entry.value !== undefined ? entry.value : entry.payload?.value;
          const color = entry.color || entry.fill || entry.payload?.color || entry.payload?.fill || '#003eac';
          return (
            <div key={idx} className="flex items-center gap-2 my-0.5">
              <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: color }}></span>
              <span className="font-medium text-gray-700 dark:text-gray-300">{name}:</span>
              <span className="font-bold text-gray-900 dark:text-gray-100">{currencyFormatter(value)}</span>
            </div>
          );
        })}
      </div>
    );
  }
  return null;
};

const DashboardPage = () => {
  const { currentRole } = useRole();
  const { theme } = useTheme();
  const [activeCategory, setActiveCategory] = React.useState<{ name: string; value: number; color: string } | null>(null);
  const [transactions, setTransactions] = useState<Tx[]>([]);
  const [pockets, setPockets] = useState<Array<{ usedAmount: number; limitAmount: number }>>([]);
  const [loading, setLoading] = useState(true);
  const [exportOpen, setExportOpen] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch('/api/transactions').then((r) => (r.ok ? r.json() : [])),
      fetch('/api/pockets').then((r) => (r.ok ? r.json() : [])),
    ])
      .then(([tx, pkt]) => {
        setTransactions(tx);
        const list = Array.isArray(pkt) ? pkt : pkt?.pockets || [];
        setPockets(list);
      })
      .finally(() => setLoading(false));
  }, []);

  const activeTx = transactions.filter((t) => t.type === 'INCOME' || t.type === 'EXPENSE');
  const pocketList = Array.isArray(pockets) ? pockets : [];

  const totalIncome = activeTx.filter((t) => t.type === 'INCOME').reduce((a, t) => a + Number(t.amount), 0);
  const totalExpense = activeTx.filter((t) => t.type === 'EXPENSE').reduce((a, t) => a + Number(t.amount), 0);
  const netCashFlow = totalIncome - totalExpense;
  const pocketUsed = pocketList.reduce((a, p) => a + Number(p.usedAmount || 0), 0);
  const totalLimit = pocketList.reduce((a, p) => a + Number(p.limitAmount || 0), 0);
  const pocketPercent = totalLimit > 0 ? (pocketUsed / totalLimit) * 100 : 0;

  const filteredSummaryCards = { totalIncome, totalExpense, netCashFlow, pocketUsed };

  const nowMonth = new Date();
  const monthlyMap = new Map<string, { month: string; income: number; expense: number }>();
  activeTx.forEach((t) => {
    const d = new Date(t.date);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    const label = d.toLocaleDateString('id-ID', { month: 'short' });
    const entry = monthlyMap.get(key) || { month: label, income: 0, expense: 0 };
    if (t.type === 'INCOME') entry.income += Number(t.amount);
    else entry.expense += Number(t.amount);
    monthlyMap.set(key, entry);
  });

  // Grafik 6 bulan terakhir yang kronologis & selalu utuh (bulan tanpa transaksi diisi 0)
  const lastSixMonths = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(nowMonth.getFullYear(), nowMonth.getMonth() - (5 - i), 1);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    const label = d.getFullYear() === nowMonth.getFullYear()
      ? d.toLocaleDateString('id-ID', { month: 'short' })
      : `${d.toLocaleDateString('id-ID', { month: 'short' })} '${String(d.getFullYear()).slice(2)}`;
    const entry = monthlyMap.get(key) || { month: label, income: 0, expense: 0 };
    return { month: label, income: entry.income, expense: entry.expense };
  });

  const getMonthValue = (offset: number, type: 'INCOME' | 'EXPENSE') => {
    const d = new Date(nowMonth.getFullYear(), nowMonth.getMonth() - offset, 1);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    const entry = monthlyMap.get(key);
    if (!entry) return 0;
    return type === 'INCOME' ? entry.income : entry.expense;
  };

  const computeTrend = (current: number, previous: number, badWhenUp: boolean): TrendMeta | null => {
    if (!previous || previous <= 0) return null;
    const pct = ((current - previous) / previous) * 100;
    const up = pct >= 0;
    return { pct, up, good: badWhenUp ? !up : up };
  };

  const incomeTrend = computeTrend(getMonthValue(0, 'INCOME'), getMonthValue(1, 'INCOME'), false);
  const expenseTrend = computeTrend(getMonthValue(0, 'EXPENSE'), getMonthValue(1, 'EXPENSE'), true);
  const netTrend = computeTrend(
    getMonthValue(0, 'INCOME') - getMonthValue(0, 'EXPENSE'),
    getMonthValue(1, 'INCOME') - getMonthValue(1, 'EXPENSE'),
    false
  );

  const expenseByCategory = new Map<string, number>();
  activeTx.filter((t) => t.type === 'EXPENSE').forEach((t) => {
    const name = t.category?.name || 'Lainnya';
    expenseByCategory.set(name, (expenseByCategory.get(name) || 0) + Number(t.amount));
  });
  const filteredCategoryExpenses = Array.from(expenseByCategory.entries())
    .map(([name, value], i) => ({ name, value, color: getCategoryColor(name, i) }))
    .sort((a, b) => b.value - a.value);

  const totalExpenseSum = filteredCategoryExpenses.reduce((acc, c) => acc + c.value, 0);

  const filteredRecentTransactions = activeTx
    .slice()
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 6)
    .map((t) => ({
      id: t.id,
      date: new Date(t.date).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }),
      description: t.description || 'Transaksi',
      category: t.category?.name || 'Lainnya',
      wallet: t.wallet?.name || '-',
      type: t.type,
      amount: Number(t.amount),
    }));

  return (
    <div className="space-y-7">
      {loading && (
        <div className="flex items-center justify-center py-16">
          <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
          <span className="ml-3 text-sm font-semibold text-gray-500 dark:text-gray-400">Memuat data keuangan...</span>
        </div>
      )}
      {!loading && (
        <>
          {/* Dashboard Page Header */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5"
            style={{ borderBottom: '1px solid rgba(148,163,184,0.2)' }}>
            <div style={{ animation: 'nexFadeInUp 0.4s cubic-bezier(0.16,1,0.3,1) forwards' }}>
              <span style={{
                fontSize: '10px', fontWeight: 800, letterSpacing: '0.15em',
                textTransform: 'uppercase', color: 'var(--theme-color)',
                display: 'inline-flex', alignItems: 'center', gap: '6px',
              }}>
                <span style={{
                  display: 'inline-block', width: '18px', height: '2px',
                  background: 'var(--theme-color)', borderRadius: '1px'
                }}></span>
                Nexmart Financial Platform
              </span>
              <h2 style={{
                fontSize: 'clamp(22px, 3vw, 30px)', fontWeight: 800,
                color: 'var(--title-color)', letterSpacing: '-0.03em',
                margin: '4px 0 4px', fontFamily: 'var(--title-font)', lineHeight: 1.15,
              }}>
                Overview <span style={{ color: 'var(--theme-color)' }}>Analytics</span>
              </h2>
              <p style={{ fontSize: '13px', color: '#94a3b8', margin: 0 }}>
                Ringkasan & statistik aktivitas keuangan keluarga real-time.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => setExportOpen(true)}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: '7px',
                  padding: '6px 14px', borderRadius: '9999px', fontSize: '11px',
                  fontWeight: 700, background: 'rgba(44,184,119,0.1)',
                  color: '#16a34a', border: '1px solid rgba(44,184,119,0.25)',
                  letterSpacing: '0.04em', cursor: 'pointer', transition: 'all 0.2s',
                }}
                onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(44,184,119,0.18)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(44,184,119,0.1)'; }}
              >
                <i className="fas fa-file-excel"></i>
                Export .xlsx
              </button>
              <span style={{
                display: 'inline-flex', alignItems: 'center', gap: '7px',
                padding: '6px 14px', borderRadius: '9999px', fontSize: '11px',
                fontWeight: 700, background: 'rgba(var(--theme-color-rgb),0.08)',
                color: 'var(--theme-color)', border: '1px solid rgba(var(--theme-color-rgb),0.15)',
                letterSpacing: '0.04em',
              }}>
                <span style={{
                  width: '7px', height: '7px', borderRadius: '50%',
                  background: 'var(--theme-color-2)',
                  boxShadow: '0 0 8px rgba(44,184,119,0.7)',
                  animation: 'pulse 1.8s ease infinite',
                }}></span>
                {currentRole} · Live
              </span>
            </div>
          </div>

          {/* ── STAT CARDS ─────────────────────────────────── */}
          <div className="nex-stat-grid">
            {/* Card 1 – Pemasukan */}
            <div className="nex-card" style={{
              animation: 'nexFadeInUp 0.45s 0.05s cubic-bezier(0.16,1,0.3,1) both',
              background: 'linear-gradient(135deg, var(--card-bg) 60%, rgba(44,184,119,0.04) 100%)',
            }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                <div>
                  <span style={{ fontSize: '10px', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#94a3b8' }}>
                    Total Pemasukan
                  </span>
                  <div className="nex-stat-value" style={{ color: 'var(--theme-color-2)', marginTop: '6px' }}>
                    {formatCurrency(filteredSummaryCards.totalIncome)}
                  </div>
                  <TrendBadge trend={incomeTrend} />
                </div>
                <div style={{
                  height: '48px', width: '48px', borderRadius: '14px', flexShrink: 0,
                  background: 'linear-gradient(135deg, rgba(44,184,119,0.15), rgba(16,185,129,0.08))',
                  border: '1px solid rgba(44,184,119,0.2)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '20px', color: 'var(--theme-color-2)',
                  boxShadow: '0 4px 16px rgba(44,184,119,0.2)',
                  transition: 'all 300ms cubic-bezier(0.34,1.56,0.64,1)',
                }} className="nex-stat-icon">
                  <i className="fas fa-wallet"></i>
                </div>
              </div>
              {/* Micro progress accent */}
              <div style={{ marginTop: '14px', height: '3px', borderRadius: '3px', background: 'rgba(44,184,119,0.1)', overflow: 'hidden' }}>
                <div style={{ height: '100%', width: '68%', borderRadius: '3px', background: 'linear-gradient(90deg, var(--theme-color-2), #34d399)', transition: 'width 1s ease' }}></div>
              </div>
            </div>

            {/* Card 2 – Pengeluaran */}
            <div className="nex-card" style={{
              animation: 'nexFadeInUp 0.45s 0.1s cubic-bezier(0.16,1,0.3,1) both',
              background: 'linear-gradient(135deg, var(--card-bg) 60%, rgba(192,35,50,0.03) 100%)',
            }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                <div>
                  <span style={{ fontSize: '10px', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#94a3b8' }}>
                    Total Pengeluaran
                  </span>
                  <div className="nex-stat-value" style={{ color: 'var(--theme-color-3)', marginTop: '6px' }}>
                    {formatCurrency(filteredSummaryCards.totalExpense)}
                  </div>
                  <TrendBadge trend={expenseTrend} />
                </div>
                <div style={{
                  height: '48px', width: '48px', borderRadius: '14px', flexShrink: 0,
                  background: 'linear-gradient(135deg, rgba(192,35,50,0.12), rgba(239,68,68,0.06))',
                  border: '1px solid rgba(192,35,50,0.18)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '20px', color: 'var(--theme-color-3)',
                  boxShadow: '0 4px 16px rgba(192,35,50,0.18)',
                }} className="nex-stat-icon">
                  <i className="fas fa-credit-card"></i>
                </div>
              </div>
              <div style={{ marginTop: '14px', height: '3px', borderRadius: '3px', background: 'rgba(192,35,50,0.08)', overflow: 'hidden' }}>
                <div style={{ height: '100%', width: '52%', borderRadius: '3px', background: 'linear-gradient(90deg, var(--theme-color-3), #f87171)' }}></div>
              </div>
            </div>

            {/* Card 3 – Net Cash Flow */}
            <div className="nex-card" style={{
              animation: 'nexFadeInUp 0.45s 0.15s cubic-bezier(0.16,1,0.3,1) both',
              background: 'linear-gradient(135deg, var(--card-bg) 60%, rgba(0,62,172,0.04) 100%)',
            }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                <div>
                  <span style={{ fontSize: '10px', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#94a3b8' }}>
                    Net Cash Flow
                  </span>
                  <div className="nex-stat-value" style={{ color: 'var(--theme-color)', marginTop: '6px' }}>
                    {formatCurrency(filteredSummaryCards.netCashFlow)}
                  </div>
                  <TrendBadge trend={netTrend} />
                </div>
                <div style={{
                  height: '48px', width: '48px', borderRadius: '14px', flexShrink: 0,
                  background: 'linear-gradient(135deg, rgba(0,62,172,0.12), rgba(99,102,241,0.08))',
                  border: '1px solid rgba(0,62,172,0.18)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '20px', color: 'var(--theme-color)',
                  boxShadow: '0 4px 16px rgba(0,62,172,0.18)',
                }} className="nex-stat-icon">
                  <i className="fas fa-chart-line"></i>
                </div>
              </div>
              <div style={{ marginTop: '14px', height: '3px', borderRadius: '3px', background: 'rgba(0,62,172,0.08)', overflow: 'hidden' }}>
                <div style={{ height: '100%', width: '40%', borderRadius: '3px', background: 'linear-gradient(90deg, var(--theme-color), #6366f1)' }}></div>
              </div>
            </div>

            {/* Card 4 – Kantong Terpakai */}
            <div className="nex-card" style={{
              animation: 'nexFadeInUp 0.45s 0.2s cubic-bezier(0.16,1,0.3,1) both',
              background: 'linear-gradient(135deg, var(--card-bg) 60%, rgba(237,142,0,0.04) 100%)',
            }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                <div>
                  <span style={{ fontSize: '10px', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#94a3b8' }}>
                    Kantong Terpakai
                  </span>
                  <div className="nex-stat-value" style={{ color: 'var(--theme-color-5)', marginTop: '6px' }}>
                    {formatCurrency(filteredSummaryCards.pocketUsed)}
                  </div>
                  <span style={{
                    display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', fontWeight: 700,
                    color: pocketPercent >= 100 ? '#ef4444' : pocketPercent >= 75 ? '#f59e0b' : '#10b981',
                    marginTop: '8px',
                  }}>
                    <i className={`fas ${pocketPercent >= 100 ? 'fa-exclamation-triangle' : pocketPercent >= 75 ? 'fa-exclamation-circle' : 'fa-check-circle'}`} style={{ fontSize: '10px' }}></i>
                    {pocketPercent.toFixed(0)}% dari total limit {totalLimit > 0 ? `(${formatCurrency(totalLimit)})` : ''}
                  </span>
                </div>
                <div style={{
                  height: '48px', width: '48px', borderRadius: '14px', flexShrink: 0,
                  background: 'linear-gradient(135deg, rgba(237,142,0,0.15), rgba(245,158,11,0.08))',
                  border: '1px solid rgba(237,142,0,0.2)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '20px', color: 'var(--theme-color-5)',
                  boxShadow: '0 4px 16px rgba(237,142,0,0.2)',
                }} className="nex-stat-icon">
                  <i className="fas fa-piggy-bank"></i>
                </div>
              </div>
              <div style={{ marginTop: '14px', height: '3px', borderRadius: '3px', background: 'rgba(237,142,0,0.1)', overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${Math.min(100, pocketPercent)}%`, borderRadius: '3px', background: 'linear-gradient(90deg, var(--theme-color-5), #fbbf24)', transition: 'width 1s ease' }}></div>
              </div>
            </div>
          </div>

          {/* Main Charts Section */}
          <div className="nex-card-grid two">
            <div className="nex-card">
              <div className="nex-card-header">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[var(--theme-color)]"></span>
                  <h6>Pemasukan vs Pengeluaran (6 Bulan Terakhir)</h6>
                </div>
                <div className="nex-card-actions">
                  <button title="Filter by Period" className="hover:bg-gray-100 dark:hover:bg-gray-700/50 px-2.5 py-1 rounded-md text-xs transition">
                    <i className="fas fa-calendar-alt text-gray-400 dark:text-gray-500 mr-1"></i> 6 Bulan Terakhir
                  </button>
                </div>
              </div>
              <div style={{ width: '100%', height: 290 }}>
                <ResponsiveContainer>
                  <AreaChart data={lastSixMonths} margin={{ top: 10, right: 10, left: -10, bottom: 5 }}>
                    <defs>
                      <linearGradient id="incomeGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--theme-color-2)" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="var(--theme-color-2)" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="expenseGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--theme-color-3)" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="var(--theme-color-3)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#263248' : '#f1f5f9'} />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: theme === 'dark' ? '#64748b' : '#9ca3af' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: theme === 'dark' ? '#64748b' : '#9ca3af' }} width={48} axisLine={false} tickLine={false} tickFormatter={formatYAxisTick} />
                    <Tooltip content={<CustomTooltip currencyFormatter={formatCurrency} />} />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 12, paddingTop: '8px' }} />
                    <Area
                      type="monotone"
                      dataKey="income"
                      name="Pemasukan"
                      stroke="var(--theme-color-2)"
                      strokeWidth={2.5}
                      fill="url(#incomeGradient)"
                      dot={false}
                      activeDot={{ r: 6, strokeWidth: 2, stroke: '#fff', fill: 'var(--theme-color-2)' }}
                      animationDuration={1200}
                      animationEasing="ease-in-out"
                    />
                    <Area
                      type="monotone"
                      dataKey="expense"
                      name="Pengeluaran"
                      stroke="var(--theme-color-3)"
                      strokeWidth={2.5}
                      fill="url(#expenseGradient)"
                      dot={false}
                      activeDot={{ r: 6, strokeWidth: 2, stroke: '#fff', fill: 'var(--theme-color-3)' }}
                      animationDuration={1200}
                      animationEasing="ease-in-out"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* ── PIE CARD – Premium Redesign ───────────────────────── */}
            <div className="nex-card" style={{ padding: '24px 22px' }}>

              {/* Card Header */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  {/* Gradient accent dot */}
                  <span style={{
                    width: '32px', height: '32px', borderRadius: '10px', flexShrink: 0,
                    background: 'linear-gradient(135deg, #f59e0b 0%, #f472b6 60%, #a78bfa 100%)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    boxShadow: '0 4px 14px rgba(245,158,11,0.35)',
                    fontSize: '13px', color: '#fff',
                  }}>
                    <i className="fas fa-chart-pie"></i>
                  </span>
                  <div>
                    <h6 style={{ margin: 0, fontSize: '13px', fontWeight: 800, color: 'var(--title-color)', letterSpacing: '-0.01em' }}>
                      Distribusi Pengeluaran
                    </h6>
                    <p style={{ margin: 0, fontSize: '10.5px', color: '#64748b', marginTop: '1px' }}>per kategori</p>
                  </div>
                </div>
                <span style={{
                  fontSize: '10.5px', fontWeight: 700, padding: '4px 10px', borderRadius: '9999px',
                  background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.2)',
                  color: '#f59e0b', letterSpacing: '0.04em',
                }}>
                  <i className="fas fa-calendar-alt" style={{ marginRight: '5px', opacity: 0.7 }}></i>Semua Waktu
                </span>
              </div>

              {/* Body */}
              {filteredCategoryExpenses.length === 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '48px 24px', textAlign: 'center' }}>
                  <div style={{
                    width: '88px', height: '88px', borderRadius: '50%',
                    background: theme === 'dark' ? 'rgba(255,255,255,0.04)' : '#f8fafc',
                    border: `2px dashed ${theme === 'dark' ? 'rgba(255,255,255,0.1)' : '#e2e8f0'}`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    marginBottom: '16px',
                  }}>
                    <i className="fas fa-receipt" style={{ fontSize: '28px', color: theme === 'dark' ? '#334155' : '#cbd5e1' }}></i>
                  </div>
                  <p style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-color)', margin: '0 0 4px' }}>Belum ada pengeluaran</p>
                  <p style={{ fontSize: '11px', color: '#94a3b8', margin: 0, maxWidth: '200px', lineHeight: 1.6 }}>Catat transaksi untuk melihat distribusi kategori di sini.</p>
                </div>
              ) : (
                <>
                  {/* Donut Chart */}
                  <div style={{ position: 'relative', width: '100%', height: '220px' }}>
                    <ResponsiveContainer>
                      <PieChart>
                        <defs>
                          {filteredCategoryExpenses.map((entry, i) => (
                            <radialGradient key={`grad-${i}`} id={`pieGrad-${i}`} cx="50%" cy="50%" r="50%">
                              <stop offset="0%" stopColor={entry.color} stopOpacity={1} />
                              <stop offset="100%" stopColor={entry.color} stopOpacity={0.75} />
                            </radialGradient>
                          ))}
                        </defs>
                        <Pie
                          data={filteredCategoryExpenses}
                          cx="50%"
                          cy="50%"
                          innerRadius={68}
                          outerRadius={96}
                          dataKey="value"
                          paddingAngle={3}
                          cornerRadius={8}
                          strokeWidth={0}
                          animationDuration={1100}
                          animationEasing="ease-out"
                          onMouseEnter={(_, index) => setActiveCategory(filteredCategoryExpenses[index])}
                          onMouseLeave={() => setActiveCategory(null)}
                        >
                          {filteredCategoryExpenses.map((entry, index) => (
                            <Cell
                              key={`cell-${index}`}
                              fill={`url(#pieGrad-${index})`}
                              style={{
                                filter: activeCategory?.name === entry.name
                                  ? `drop-shadow(0 0 8px ${entry.color}88) brightness(1.12)`
                                  : 'none',
                                transform: activeCategory?.name === entry.name ? 'scale(1.04)' : 'scale(1)',
                                transformOrigin: 'center center',
                                transition: 'all 0.25s cubic-bezier(0.16,1,0.3,1)',
                                cursor: 'pointer',
                              }}
                            />
                          ))}
                        </Pie>
                        <Tooltip content={<CustomTooltip currencyFormatter={formatCurrency} />} />
                      </PieChart>
                    </ResponsiveContainer>

                    {/* ── Premium Center Label ── */}
                    <div style={{
                      position: 'absolute', inset: 0,
                      display: 'flex', flexDirection: 'column',
                      alignItems: 'center', justifyContent: 'center',
                      pointerEvents: 'none', textAlign: 'center',
                    }}>
                      {/* Outer subtle ring */}
                      <div style={{
                        position: 'absolute',
                        width: '148px', height: '148px',
                        borderRadius: '50%',
                        border: `1.5px solid ${activeCategory ? activeCategory.color + '44' : 'rgba(108,143,255,0.15)'
                          }`,
                        pointerEvents: 'none',
                        transition: 'border-color 0.3s ease',
                      }} />
                      <span style={{
                        fontSize: '9.5px', fontWeight: 800, letterSpacing: '0.12em',
                        textTransform: 'uppercase',
                        color: activeCategory ? activeCategory.color : '#64748b',
                        marginBottom: '2px',
                        transition: 'color 0.25s ease',
                      }}>
                        {activeCategory ? activeCategory.name : 'Total'}
                      </span>
                      <span style={{
                        fontSize: 'clamp(11px, 1.4vw, 14px)', fontWeight: 900,
                        color: 'var(--title-color)', letterSpacing: '-0.02em',
                        lineHeight: 1.2,
                      }}>
                        {formatCurrency(activeCategory ? activeCategory.value : totalExpenseSum)}
                      </span>
                      {activeCategory && totalExpenseSum > 0 && (
                        <span style={{
                          fontSize: '11px', fontWeight: 800, marginTop: '3px',
                          color: activeCategory.color,
                        }}>
                          {((activeCategory.value / totalExpenseSum) * 100).toFixed(1)}%
                        </span>
                      )}
                      {!activeCategory && (
                        <span style={{ fontSize: '9px', color: '#94a3b8', marginTop: '2px', fontWeight: 600 }}>
                          {filteredCategoryExpenses.length} kategori
                        </span>
                      )}
                    </div>
                  </div>

                  {/* ── Premium Legend with mini progress bars ── */}
                  <div style={{
                    marginTop: '18px',
                    paddingTop: '16px',
                    borderTop: `1px solid ${theme === 'dark' ? 'rgba(108,143,255,0.1)' : 'rgba(148,163,184,0.15)'}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}>
                    {filteredCategoryExpenses.slice(0, 5).map((cat) => {
                      const pct = totalExpenseSum > 0 ? (cat.value / totalExpenseSum) * 100 : 0;
                      const isHovered = activeCategory?.name === cat.name;
                      return (
                        <div
                          key={cat.name}
                          onMouseEnter={() => setActiveCategory(cat)}
                          onMouseLeave={() => setActiveCategory(null)}
                          style={{
                            padding: '9px 12px',
                            borderRadius: '12px',
                            cursor: 'pointer',
                            background: isHovered
                              ? `${cat.color}18`
                              : theme === 'dark' ? 'rgba(255,255,255,0.03)' : 'rgba(248,250,252,0.8)',
                            border: `1px solid ${isHovered ? cat.color + '44' : 'transparent'}`,
                            transition: 'all 0.2s ease',
                          }}
                        >
                          {/* Row: dot + name + percent */}
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                              <span style={{
                                width: '8px', height: '8px', borderRadius: '50%',
                                background: cat.color, flexShrink: 0,
                                boxShadow: isHovered ? `0 0 8px ${cat.color}` : 'none',
                                transition: 'box-shadow 0.2s ease',
                              }} />
                              <span style={{
                                fontSize: '12px', fontWeight: 600,
                                color: isHovered ? cat.color : 'var(--text-color)',
                                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                                transition: 'color 0.2s ease',
                              }}>{cat.name}</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', flexShrink: 0 }}>
                              <span style={{ fontSize: '11px', fontWeight: 800, color: cat.color }}>{pct.toFixed(1)}%</span>
                              <span style={{ fontSize: '10px', fontWeight: 500, color: '#94a3b8' }}>{formatCurrency(cat.value)}</span>
                            </div>
                          </div>
                          {/* Mini progress bar */}
                          <div style={{ height: '4px', borderRadius: '4px', background: theme === 'dark' ? 'rgba(255,255,255,0.06)' : '#f1f5f9', overflow: 'hidden' }}>
                            <div style={{
                              height: '100%', borderRadius: '4px',
                              width: `${pct}%`,
                              background: `linear-gradient(90deg, ${cat.color}cc, ${cat.color})`,
                              boxShadow: isHovered ? `0 0 6px ${cat.color}88` : 'none',
                              transition: 'width 0.8s ease, box-shadow 0.2s ease',
                            }} />
                          </div>
                        </div>
                      );
                    })}
                    {filteredCategoryExpenses.length > 5 && (
                      <p style={{ textAlign: 'center', fontSize: '11px', color: '#64748b', margin: '4px 0 0', fontWeight: 600 }}>
                        + {filteredCategoryExpenses.length - 5} kategori lainnya
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Recent Transactions Table Card */}
          <div className="nex-card mt-6">
            <div className="nex-card-header">
              <div className="flex items-center gap-2">
                <i className="fas fa-list-alt text-[var(--theme-color)]"></i>
                <h6>Transaksi Terbaru</h6>
              </div>
              <div className="nex-card-actions">
                <button title="View All Transactions" className="text-xs font-semibold text-[var(--theme-color)] hover:underline">
                  Lihat Semua <i className="fas fa-chevron-right text-[10px] ml-1"></i>
                </button>
              </div>
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="nex-table">
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Deskripsi</th>
                    <th>Kategori</th>
                    <th>Wallet</th>
                    <th>Tipe</th>
                    <th className="text-right">Jumlah</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRecentTransactions.map((transaction) => {
                    const getCategoryIcon = (cat: string) => {
                      switch (cat.toLowerCase()) {
                        case 'makanan': return 'fa-utensils text-amber-500';
                        case 'elektronik': return 'fa-laptop text-blue-500';
                        case 'transportasi': return 'fa-car text-indigo-500';
                        case 'kesehatan': return 'fa-heartbeat text-rose-500';
                        case 'gaji': return 'fa-money-bill-wave text-emerald-500';
                        default: return 'fa-shopping-bag text-gray-500';
                      }
                    };

                    return (
                      <tr key={transaction.id} className="hover:bg-slate-50/80 dark:hover:bg-gray-700/30 transition-colors">
                        <td className="text-gray-500 dark:text-gray-400 text-xs font-medium">{transaction.date}</td>
                        <td className="font-medium text-gray-900 dark:text-gray-100">{transaction.description}</td>
                        <td>
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-gray-100 dark:bg-gray-700/60 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-600">
                            <i className={`fas ${getCategoryIcon(transaction.category)} text-[11px]`}></i>
                            {transaction.category}
                          </span>
                        </td>
                        <td>
                          <span className="inline-flex items-center gap-1 text-xs text-gray-600 dark:text-gray-300 font-semibold">
                            <i className="fas fa-wallet text-gray-400 dark:text-gray-500 text-[11px]"></i>
                            {transaction.wallet}
                          </span>
                        </td>
                        <td>
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${transaction.type === 'INCOME'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30'
                            : 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30'
                            }`}>
                            <i className={`fas ${transaction.type === 'INCOME' ? 'fa-arrow-down' : 'fa-arrow-up'} text-[9px]`}></i>
                            {transaction.type}
                          </span>
                        </td>
                        <td className={`text-right font-bold text-sm ${transaction.type === 'INCOME' ? 'text-[var(--theme-color-2)]' : 'text-[var(--theme-color-3)]'
                          }`}>
                          {transaction.type === 'INCOME' ? '+' : '-'} {formatCurrency(transaction.amount)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {filteredRecentTransactions.length === 0 && (
                <p className="py-6 text-center text-xs sm:text-sm text-gray-500 dark:text-gray-400">Belum ada transaksi. Catat pengeluaran lewat Telegram bot atau tombol tambah.</p>
              )}
            </div>
          </div>
        </>
      )}
      <ExportModal isOpen={exportOpen} onClose={() => setExportOpen(false)} />
    </div>
  );
};

export default DashboardPage;