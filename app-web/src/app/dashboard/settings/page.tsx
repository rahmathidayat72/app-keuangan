// app-web/src/app/dashboard/settings/page.tsx
'use client';

import React, { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRole } from '@/context/RoleContext';
import { useTheme } from '@/context/ThemeContext';

interface HouseholdData {
  id: string;
  name: string;
  inviteCode: string | null;
  currency: string;
}

export default function SettingsPage() {
  const { data: session, update: updateSession } = useSession();
  const { currentRole } = useRole();
  const { theme, setTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<'profile' | 'notifications' | 'security' | 'preferences'>('profile');
  const [saved, setSaved] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [copied, setCopied] = useState(false);
  const [household, setHousehold] = useState<HouseholdData | null>(null);
  const [loadingHousehold, setLoadingHousehold] = useState(true);
  const [name, setName] = useState(session?.user?.name || '');
  const [notifyWeekly, setNotifyWeekly] = useState(true);
  const [notifyMonthly, setNotifyMonthly] = useState(true);

  useEffect(() => {
    async function fetchData() {
      try {
        const [householdRes, meRes] = await Promise.all([
          fetch('/api/households'),
          fetch('/api/auth/me'),
        ]);
        if (householdRes.ok) setHousehold(await householdRes.json());
        if (meRes.ok) {
          const me = await meRes.json();
          if (me?.user) {
            setName(me.user.name || session?.user?.name || '');
            setNotifyWeekly(me.user.notifyWeekly ?? true);
            setNotifyMonthly(me.user.notifyMonthly ?? true);
          }
        }
      } catch (err) {
        console.error('Gagal mengambil data:', err);
      } finally {
        setLoadingHousehold(false);
      }
    }
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const inviteCode = household?.inviteCode || 'Belum Ada Kode';

  const handleCopyCode = () => {
    if (household?.inviteCode) {
      navigator.clipboard.writeText(household.inviteCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/auth/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim() || undefined,
          notifyWeekly,
          notifyMonthly,
        }),
      });
      if (res.ok) {
        await updateSession();
        setSavedMsg('Pengaturan berhasil disimpan!');
      } else {
        const data = await res.json();
        setSavedMsg(`Gagal menyimpan: ${data?.message || 'Terjadi kesalahan'}`);
      }
    } catch {
      setSavedMsg('Terjadi kesalahan sistem. Silakan coba lagi.');
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-200/60 dark:border-gray-700/60 pb-4">
        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--theme-color)]">
            Account Management
          </span>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--title-color)] tracking-tight">
            Pengaturan Aplikasi
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            Kelola profil, notifikasi, keamanan, dan preferensi akun Anda.
          </p>
        </div>
        <div className="shrink-0">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-blue-50 dark:bg-blue-500/15 text-[var(--theme-color)] border border-blue-100 dark:border-blue-500/30">
            <i className="fas fa-user-shield text-xs"></i> Role: {session?.user?.role || currentRole}
          </span>
        </div>
      </div>

      {/* Settings Navigation Tabs */}
      <div className="flex overflow-x-auto border-b border-gray-200 dark:border-gray-700 gap-1 pb-px scrollbar-none">
        {[
          { id: 'profile', label: 'Profil Pengguna', icon: 'fas fa-user-circle' },
          { id: 'notifications', label: 'Notifikasi', icon: 'fas fa-bell' },
          { id: 'security', label: 'Keamanan', icon: 'fas fa-lock' },
          { id: 'preferences', label: 'Preferensi Dashboard', icon: 'fas fa-sliders-h' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as 'profile' | 'notifications' | 'security' | 'preferences')}
            className={`flex items-center gap-2 py-2.5 px-4 text-xs sm:text-sm font-bold border-b-2 whitespace-nowrap transition-all ${
              activeTab === tab.id
                ? 'border-[var(--theme-color)] text-[var(--theme-color)] bg-blue-50/50 dark:bg-blue-500/10 rounded-t-lg'
                : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/40 rounded-t-lg'
            }`}
          >
            <i className={`${tab.icon} text-xs`}></i>
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Save Success Banner */}
      {saved && (
        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-xs sm:text-sm font-semibold flex items-center gap-2 animate-fadeIn">
          <i className="fas fa-check-circle text-emerald-600 text-base"></i>
          <span>{savedMsg}</span>
        </div>
      )}

      {/* Tab Contents */}
      <form onSubmit={handleSave} className="nex-card space-y-6">
        {activeTab === 'profile' && (
          <div className="space-y-4">
            <h4 className="text-base font-bold text-gray-800 dark:text-gray-100 border-b border-gray-100 dark:border-gray-700 pb-2 flex items-center gap-2">
              <i className="fas fa-id-card text-[var(--theme-color)]"></i> Informasi Profil & Keluarga
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Nama Lengkap</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nama Anda"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-[#0d1526] dark:text-gray-200 focus:outline-none focus:border-[var(--theme-color)] focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-500/30"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Alamat Email</label>
                <input
                  type="email"
                  defaultValue={session?.user?.email || 'user@example.com'}
                  disabled
                  className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-800/50 text-gray-500 dark:text-gray-400 cursor-not-allowed"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Nama Keluarga (Household)</label>
                <input
                  type="text"
                  disabled
                  value={loadingHousehold ? 'Memuat...' : household?.name || 'Keluarga'}
                  className="w-full px-3 py-2 text-sm font-semibold rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-800/50 text-gray-700 dark:text-gray-300 cursor-not-allowed"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Peran dalam Keluarga</label>
                <input
                  type="text"
                  disabled
                  value={(session?.user?.role || currentRole) === 'ADMIN' ? 'Kepala Keluarga (Admin)' : (session?.user?.role || currentRole) === 'SUPER_ADMIN' ? 'Super Admin (Sistem)' : 'Anggota Keluarga'}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-800/50 text-gray-500 dark:text-gray-400 cursor-not-allowed"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Kode Undangan Keluarga (Invite Code)</label>
                <div className="flex items-center gap-2 max-w-md">
                  <input
                    type="text"
                    disabled
                    value={loadingHousehold ? 'Memuat kode...' : inviteCode}
                    className="w-full px-3.5 py-2 text-sm font-mono font-bold tracking-wider rounded-lg border border-blue-200 dark:border-blue-500/30 bg-blue-50 dark:bg-blue-500/10 text-[var(--theme-color)] cursor-not-allowed"
                  />
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    disabled={!household?.inviteCode}
                    className="shrink-0 px-4 py-2 text-xs font-bold text-white bg-[var(--theme-color)] hover:opacity-90 rounded-lg transition-all shadow-sm active:scale-95 disabled:opacity-50 flex items-center gap-1.5"
                  >
                    <i className={`fas ${copied ? 'fa-check' : 'fa-copy'}`}></i>
                    <span>{copied ? 'Tersalin!' : 'Salin Kode'}</span>
                  </button>
                </div>
                <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-1.5">
                  Bagikan kode undangan di atas kepada anggota keluarga Anda agar dapat mendaftar dan bergabung ke dasbor keuangan keluarga ini.
                </p>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'notifications' && (
          <div className="space-y-4">
            <h4 className="text-base font-bold text-gray-800 dark:text-gray-100 border-b border-gray-100 dark:border-gray-700 pb-2 flex items-center gap-2">
              <i className="fas fa-bell text-[var(--theme-color)]"></i> Pengaturan Notifikasi
            </h4>
            <div className="space-y-3">
              {[
                { key: 'weekly', title: 'Rekap Mingguan Keuangan', desc: 'Terima ringkasan transaksi & pengeluaran setiap akhir minggu.', checked: notifyWeekly, setter: setNotifyWeekly },
                { key: 'monthly', title: 'Rekap Bulanan Keuangan', desc: 'Terima ringkasan transaksi & pengeluaran setiap akhir bulan.', checked: notifyMonthly, setter: setNotifyMonthly },
                { key: 'overbudget', title: 'Peringatan Limit Kantong', desc: 'Kirim notifikasi saat kantong mencapai 75% & 100% dari limit.', checked: true, setter: null },
              ].map((item) => (
                <div key={item.key} className="flex items-center justify-between py-2 border-b border-gray-50 dark:border-gray-700/50 last:border-0 gap-4">
                  <div>
                    <p className="text-sm font-bold text-gray-800 dark:text-gray-100">{item.title}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{item.desc}</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={(e) => item.setter && item.setter(e.target.checked)}
                    disabled={!item.setter}
                    className="h-4 w-4 text-[var(--theme-color)] rounded border-gray-300 dark:border-gray-600 focus:ring-blue-500"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'security' && (
          <div className="space-y-4">
            <h4 className="text-base font-bold text-gray-800 dark:text-gray-100 border-b border-gray-100 dark:border-gray-700 pb-2 flex items-center gap-2">
              <i className="fas fa-shield-alt text-[var(--theme-color)]"></i> Keamanan Akun
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Kata Sandi Saat Ini</label>
                <input
                  type="password"
                  placeholder="••••••••"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-[#0d1526] dark:text-gray-200 focus:outline-none focus:border-[var(--theme-color)]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Kata Sandi Baru</label>
                <input
                  type="password"
                  placeholder="Min. 8 Karakter"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-[#0d1526] dark:text-gray-200 focus:outline-none focus:border-[var(--theme-color)]"
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'preferences' && (
          <div className="space-y-4">
            <h4 className="text-base font-bold text-gray-800 dark:text-gray-100 border-b border-gray-100 dark:border-gray-700 pb-2 flex items-center gap-2">
              <i className="fas fa-sliders-h text-[var(--theme-color)]"></i> Preferensi Tampilan
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Mata Uang Utama</label>
                <select className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-[#0d1526] dark:text-gray-200 focus:outline-none focus:border-[var(--theme-color)]">
                  <option value="IDR">Rupiah (IDR - Rp)</option>
                  <option value="USD">US Dollar (USD - $)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Tema Tampilan</label>
                <select
                  value={theme}
                  onChange={(e) => setTheme(e.target.value as 'light' | 'dark')}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-[#0d1526] dark:text-gray-200 focus:outline-none focus:border-[var(--theme-color)]"
                >
                  <option value="light">Mode Terang (Nexmart Light)</option>
                  <option value="dark">Mode Gelap (Nexmart Dark)</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="pt-4 border-t border-gray-100 dark:border-gray-700 flex justify-end gap-2">
          <button type="button" className="px-4 py-2 text-xs sm:text-sm font-semibold text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200">
            Batal
          </button>
          <button type="submit" className="nex-btn-primary text-xs sm:text-sm py-2 px-5">
            Simpan Perubahan
          </button>
        </div>
      </form>
    </div>
  );
}
