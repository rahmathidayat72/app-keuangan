// app-web/src/app/dashboard/page.tsx
'use client';

import React, { useEffect, useState } from 'react';
import {
  AreaChart, Area, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell,
} from 'recharts';
import { ValueType } from 'recharts/types/component/DefaultTooltipContent';
import { useRole } from '@/context/RoleContext';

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

interface CategoryItem { id: string; name: string; type: string; color: string }

const CATEGORY_COLORS: Record<string, string> = {
  Makanan: '#f59e0b',
  Transportasi: '#6366f1',
  Belanja: '#ec4899',
  Kesehatan: '#ef4444',
  Gaji: '#10b981',
  Refund: '#06b6d4',
};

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
      <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 shadow-lg backdrop-blur-xs text-xs z-50 pointer-events-none">
        {label && <p className="font-bold text-gray-800 mb-1">{label}</p>}
        {payload.map((entry, idx) => {
          const name = entry.name || entry.payload?.name || '';
          const value = entry.value !== undefined ? entry.value : entry.payload?.value;
          const color = entry.color || entry.fill || entry.payload?.color || entry.payload?.fill || '#003eac';
          return (
            <div key={idx} className="flex items-center gap-2 my-0.5">
              <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: color }}></span>
              <span className="font-medium text-gray-700">{name}:</span>
              <span className="font-bold text-gray-900">{currencyFormatter(value)}</span>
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
  const [activeCategory, setActiveCategory] = React.useState<{ name: string; value: number; color: string } | null>(null);
  const [transactions, setTransactions] = useState<Tx[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [pockets, setPockets] = useState<Array<{ usedAmount: number }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch('/api/transactions').then((r) => (r.ok ? r.json() : [])),
      fetch('/api/categories').then((r) => (r.ok ? r.json() : [])),
      fetch('/api/pockets').then((r) => (r.ok ? r.json() : [])),
    ])
      .then(([tx, cat, pkt]) => {
        setTransactions(tx);
        setCategories(cat);
        setPockets(pkt);
      })
      .finally(() => setLoading(false));
  }, []);

  const activeTx = transactions.filter((t) => t.type === 'INCOME' || t.type === 'EXPENSE');

  const totalIncome = activeTx.filter((t) => t.type === 'INCOME').reduce((a, t) => a + Number(t.amount), 0);
  const totalExpense = activeTx.filter((t) => t.type === 'EXPENSE').reduce((a, t) => a + Number(t.amount), 0);
  const netCashFlow = totalIncome - totalExpense;
  const pocketUsed = pockets.reduce((a, p) => a + Number(p.usedAmount || 0), 0);

  const filteredSummaryCards = { totalIncome, totalExpense, netCashFlow, pocketUsed };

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
  const filteredMonthlySummary = Array.from(monthlyMap.values()).sort((a, b) => a.month.localeCompare(b.month));

  const expenseByCategory = new Map<string, number>();
  activeTx.filter((t) => t.type === 'EXPENSE').forEach((t) => {
    const name = t.category?.name || 'Lainnya';
    expenseByCategory.set(name, (expenseByCategory.get(name) || 0) + Number(t.amount));
  });
  const filteredCategoryExpenses = Array.from(expenseByCategory.entries())
    .map(([name, value]) => ({ name, value, color: CATEGORY_COLORS[name] || '#94a3b8' }))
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
          <span className="ml-3 text-sm font-semibold text-gray-500">Memuat data keuangan...</span>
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
          background: 'linear-gradient(135deg, #ffffff 60%, rgba(44,184,119,0.04) 100%)',
        }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <div>
              <span style={{ fontSize: '10px', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#94a3b8' }}>
                Total Pemasukan
              </span>
              <div className="nex-stat-value" style={{ color: 'var(--theme-color-2)', marginTop: '6px' }}>
                {formatCurrency(filteredSummaryCards.totalIncome)}
              </div>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', fontWeight: 700, color: '#10b981', marginTop: '8px' }}>
                <i className="fas fa-arrow-trend-up" style={{ fontSize: '10px' }}></i> +12.5% bulan ini
              </span>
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
          background: 'linear-gradient(135deg, #ffffff 60%, rgba(192,35,50,0.03) 100%)',
        }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <div>
              <span style={{ fontSize: '10px', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#94a3b8' }}>
                Total Pengeluaran
              </span>
              <div className="nex-stat-value" style={{ color: 'var(--theme-color-3)', marginTop: '6px' }}>
                {formatCurrency(filteredSummaryCards.totalExpense)}
              </div>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', fontWeight: 700, color: '#ef4444', marginTop: '8px' }}>
                <i className="fas fa-arrow-up" style={{ fontSize: '10px' }}></i> +8.2% bulan ini
              </span>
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
          background: 'linear-gradient(135deg, #ffffff 60%, rgba(0,62,172,0.04) 100%)',
        }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <div>
              <span style={{ fontSize: '10px', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#94a3b8' }}>
                Net Cash Flow
              </span>
              <div className="nex-stat-value" style={{ color: 'var(--theme-color)', marginTop: '6px' }}>
                {formatCurrency(filteredSummaryCards.netCashFlow)}
              </div>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', fontWeight: 700, color: '#3b82f6', marginTop: '8px' }}>
                <i className="fas fa-arrow-down" style={{ fontSize: '10px' }}></i> -4.1% stabil
              </span>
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
          background: 'linear-gradient(135deg, #ffffff 60%, rgba(237,142,0,0.04) 100%)',
        }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <div>
              <span style={{ fontSize: '10px', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#94a3b8' }}>
                Kantong Terpakai
              </span>
              <div className="nex-stat-value" style={{ color: 'var(--theme-color-5)', marginTop: '6px' }}>
                {formatCurrency(filteredSummaryCards.pocketUsed)}
              </div>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', fontWeight: 700, color: '#f59e0b', marginTop: '8px' }}>
                <i className="fas fa-exclamation-triangle" style={{ fontSize: '10px' }}></i> 78% dari limit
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
            <div style={{ height: '100%', width: '78%', borderRadius: '3px', background: 'linear-gradient(90deg, var(--theme-color-5), #fbbf24)' }}></div>
          </div>
        </div>
      </div>

      {/* Main Charts Section */}
      <div className="nex-card-grid two">
        <div className="nex-card">
          <div className="nex-card-header">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[var(--theme-color)]"></span>
              <h6>Pemasukan vs Pengeluaran Tahunan</h6>
            </div>
            <div className="nex-card-actions">
              <button title="Filter by Year" className="hover:bg-gray-100 px-2.5 py-1 rounded-md text-xs transition">
                <i className="fas fa-calendar-alt text-gray-400 mr-1"></i> Tahun Ini
              </button>
            </div>
          </div>
          <div style={{ width: '100%', height: 290 }}>
            <ResponsiveContainer>
              <AreaChart data={filteredMonthlySummary} margin={{ top: 10, right: 10, left: -10, bottom: 5 }}>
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
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#9ca3af' }} width={48} axisLine={false} tickLine={false} tickFormatter={formatYAxisTick} />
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

        <div className="nex-card">
          <div className="nex-card-header">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[var(--theme-color-5)]"></span>
              <h6>Kategori Pengeluaran Terbanyak</h6>
            </div>
            <div className="nex-card-actions">
              <button title="Filter by Period" className="hover:bg-gray-100 px-2.5 py-1 rounded-md text-xs transition">
                <i className="fas fa-filter text-gray-400 mr-1"></i> Bulan Ini
              </button>
            </div>
          </div>
          <div className="relative flex flex-col items-center justify-center min-h-[300px]">
            <div style={{ width: '100%', height: 240 }} className="relative">
              <ResponsiveContainer>
                <PieChart>
                  <Pie
                    data={filteredCategoryExpenses}
                    cx="50%"
                    cy="50%"
                    innerRadius={65}
                    outerRadius={90}
                    dataKey="value"
                    paddingAngle={4}
                    cornerRadius={6}
                    strokeWidth={0}
                    animationDuration={1000}
                    onMouseEnter={(_, index) => setActiveCategory(filteredCategoryExpenses[index])}
                    onMouseLeave={() => setActiveCategory(null)}
                  >
                    {filteredCategoryExpenses.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={entry.color}
                        style={{
                          filter: activeCategory && activeCategory.name === entry.name ? 'brightness(1.1)' : 'none',
                          transform: activeCategory && activeCategory.name === entry.name ? 'scale(1.03)' : 'scale(1)',
                          transformOrigin: 'center center',
                          transition: 'all 0.2s ease',
                          cursor: 'pointer',
                        }}
                      />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip currencyFormatter={formatCurrency} />} />
                </PieChart>
              </ResponsiveContainer>
              {/* Sleek Dynamic Center Content inside Donut */}
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-4">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                  {activeCategory ? activeCategory.name : 'Total'}
                </span>
                <span className="text-sm sm:text-base font-bold text-gray-900 leading-tight">
                  {formatCurrency(activeCategory ? activeCategory.value : totalExpenseSum)}
                </span>
                {activeCategory && totalExpenseSum > 0 && (
                  <span className="text-[10px] font-bold text-[var(--theme-color)] mt-0.5">
                    {((activeCategory.value / totalExpenseSum) * 100).toFixed(1)}%
                  </span>
                )}
              </div>
            </div>

            {/* Clean Legend Breakdown inside Card */}
            <div className="w-full mt-2 grid grid-cols-2 sm:grid-cols-3 gap-2 border-t border-gray-100 pt-3">
              {filteredCategoryExpenses.map((cat) => {
                const percent = totalExpenseSum > 0 ? ((cat.value / totalExpenseSum) * 100).toFixed(0) : '0';
                const isHovered = activeCategory?.name === cat.name;
                return (
                  <div
                    key={cat.name}
                    onMouseEnter={() => setActiveCategory(cat)}
                    onMouseLeave={() => setActiveCategory(null)}
                    className={`flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg text-xs transition cursor-pointer ${
                      isHovered ? 'bg-blue-50 ring-1 ring-blue-200' : 'bg-gray-50 hover:bg-gray-100'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: cat.color }}></span>
                      <span className="font-medium text-gray-700 truncate">{cat.name}</span>
                    </div>
                    <span className="font-semibold text-gray-900 shrink-0">{percent}%</span>
                  </div>
                );
              })}
            </div>
          </div>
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
                  <tr key={transaction.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="text-gray-500 text-xs font-medium">{transaction.date}</td>
                    <td className="font-medium text-gray-900">{transaction.description}</td>
                    <td>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-700 border border-gray-200">
                        <i className={`fas ${getCategoryIcon(transaction.category)} text-[11px]`}></i>
                        {transaction.category}
                      </span>
                    </td>
                    <td>
                      <span className="inline-flex items-center gap-1 text-xs text-gray-600 font-semibold">
                        <i className="fas fa-wallet text-gray-400 text-[11px]"></i>
                        {transaction.wallet}
                      </span>
                    </td>
                    <td>
                      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        transaction.type === 'INCOME'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}>
                        <i className={`fas ${transaction.type === 'INCOME' ? 'fa-arrow-down' : 'fa-arrow-up'} text-[9px]`}></i>
                        {transaction.type}
                      </span>
                    </td>
                    <td className={`text-right font-bold text-sm ${
                      transaction.type === 'INCOME' ? 'text-[var(--theme-color-2)]' : 'text-[var(--theme-color-3)]'
                    }`}>
                      {transaction.type === 'INCOME' ? '+' : '-'} {formatCurrency(transaction.amount)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filteredRecentTransactions.length === 0 && (
            <p className="py-6 text-center text-xs sm:text-sm text-gray-500">Belum ada transaksi. Catat pengeluaran lewat Telegram bot atau tombol tambah.</p>
          )}
        </div>
      </div>
      </>
      )}
    </div>
  );
};

export default DashboardPage;