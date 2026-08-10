// app-web/src/components/ui/AccountSection.tsx
'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useRole } from '@/context/RoleContext';

interface AccountSectionProps {
  children: React.ReactNode;
}

const navGroups = [
  {
    label: 'Navigasi Utama',
    links: [
      {
        href: '/dashboard',
        label: 'Overview',
        sub: 'Analytics & Statistik',
        icon: 'fas fa-chart-pie',
        color: '#818cf8',
        bg: 'rgba(129,140,248,0.15)',
      },
      {
        href: '/dashboard/pockets',
        label: 'Pocket Budget',
        sub: 'Kelola kantong dana',
        icon: 'fas fa-layer-group',
        color: '#f59e0b',
        bg: 'rgba(245,158,11,0.15)',
      },
      {
        href: '/dashboard/savings',
        label: 'Savings Goal',
        sub: 'Progres tabungan',
        icon: 'fas fa-seedling',
        color: '#34d399',
        bg: 'rgba(52,211,153,0.15)',
      },
      {
        href: '/dashboard/wallets',
        label: 'Wallet & Rekening',
        sub: 'Sumber dana keluarga',
        icon: 'fas fa-vault',
        color: '#22d3ee',
        bg: 'rgba(34,211,238,0.15)',
      },
    ],
  },
  {
    label: 'Manajemen',
    links: [
{
        href: '/dashboard/trash',
        label: 'Trash & Restore',
        sub: 'Data terhapus',
        icon: 'fas fa-trash-alt',
        color: '#ef4444',
        bg: 'rgba(239,68,68,0.15)',
        roles: ['ADMIN', 'SUPER_ADMIN'],
      },
      {
        href: '/dashboard/categories',
        label: 'Kategori',
        sub: 'Kelompok transaksi',
        icon: 'fas fa-tags',
        color: '#f97316',
        bg: 'rgba(249,115,22,0.15)',
        roles: ['ADMIN', 'SUPER_ADMIN'],
      },
      {
        href: '/dashboard/activity-logs',
        label: 'Log Aktivitas',
        sub: 'Riwayat aksi pengguna',
        icon: 'fas fa-history',
        color: '#8b5cf6',
        bg: 'rgba(139,92,246,0.15)',
        roles: ['ADMIN', 'SUPER_ADMIN'],
      },
      {
        href: '/dashboard/settings',
        label: 'Pengaturan',
        sub: 'Konfigurasi akun',
        icon: 'fas fa-sliders',
        color: '#94a3b8',
        bg: 'rgba(148,163,184,0.15)',
      },
    ],
  },
];


const SidebarContent: React.FC<{
  currentRole: string;
  pathname: string;
  collapsed?: boolean;
  onLinkClick?: () => void;
}> = ({ currentRole, pathname, collapsed = false, onLinkClick }) => {
  const { data: session } = useSession();
  const user = session?.user;
  const name = user?.name || 'Nama Pengguna';
  const email = user?.email || 'user@example.com';
  const image = user?.image || '';

  const initials = (name || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="flex flex-col h-full">
      {/* User Profile Section */}
      <div className="nex-sidebar-profile">
        <div className={`nex-avatar-wrap ${collapsed ? 'collapsed' : ''}`}>
          <div className="nex-avatar-ring">
            <div className="nex-avatar">
              {image ? (
                <Image src={image} alt="User Avatar" fill sizes="68px" className="object-cover" />
              ) : (
                <span className="w-full h-full flex items-center justify-center text-lg font-extrabold text-white bg-[var(--theme-color)]">
                  {initials}
                </span>
              )}
            </div>
          </div>
          {!collapsed && (
            <div className="nex-user-details">
              <h4>{name}</h4>
              <p>{email}</p>
              <span className="nex-role-pill">{currentRole}</span>
            </div>
          )}
        </div>
      </div>

    {/* Navigation Groups */}
    <nav className="nex-sidebar-nav flex-1 overflow-y-auto">
      {navGroups.map((group) => (
        <div key={group.label} className="nex-nav-group">
          {!collapsed && (
            <span className="nex-nav-group-label">{group.label}</span>
          )}
          <ul>
            {group.links.map((link) => {
              if (link.roles && !link.roles.includes(currentRole)) return null;
              const isActive = pathname === link.href;
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    onClick={onLinkClick}
                    className={`nex-nav-item-v2 ${isActive ? 'active' : ''}`}
                    title={collapsed ? link.label : undefined}
                  >
                    {/* Active indicator bar */}
                    {isActive && <span className="nex-nav-indicator" />}

                    {/* Icon Badge */}
                    <span
                      className="nex-nav-icon-badge"
                      style={{
                        backgroundColor: isActive ? link.color : link.bg,
                        color: isActive ? '#ffffff' : link.color,
                      }}
                    >
                      <i className={link.icon}></i>
                    </span>

                    {/* Label */}
                    {!collapsed && (
                      <span className="nex-nav-text">
                        <span className="nex-nav-label">{link.label}</span>
                        <span className="nex-nav-sub">{link.sub}</span>
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>

    {/* Footer Branding */}
    {!collapsed && (
      <div className="nex-sidebar-footer">
        <div className="nex-sidebar-footer-inner">
          <div className="nex-sidebar-brand-dot"></div>
          <div>
            <span className="nex-sidebar-brand-name">Nexmart Finance</span>
            <span className="nex-sidebar-brand-ver">v1.0.0 · {new Date().getFullYear()}</span>
          </div>
        </div>
      </div>
    )}
    </div>
  );
};

const AccountSection: React.FC<AccountSectionProps> = ({ children }) => {
  const { currentRole } = useRole();
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  return (
    <section className="nex-account-wrap">
      <div className="nex-account-grid">

        {/* Desktop Sidebar */}
        <aside className={`nex-sidebar-v2 hidden lg:flex flex-col ${isSidebarCollapsed ? 'collapsed' : ''}`}>
          {/* Collapse Toggle */}
          <div className="nex-sidebar-topbar">
            {!isSidebarCollapsed && (
              <div className="flex items-center gap-2">
                <div className="nex-topbar-logo-dot"></div>
                <span className="nex-topbar-brand">Nexmart</span>
              </div>
            )}
            <button
              type="button"
              aria-label="Toggle Desktop Sidebar"
              className="nex-sidebar-toggle"
              onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
              title={isSidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
            >
              <i className={`fas ${isSidebarCollapsed ? 'fa-chevron-right' : 'fa-chevron-left'} text-xs`}></i>
            </button>
          </div>

          <SidebarContent
            currentRole={currentRole}
            pathname={pathname}
            collapsed={isSidebarCollapsed}
          />
        </aside>

        {/* Mobile Backdrop */}
        <div
          className={`fixed inset-0 bg-black/70 backdrop-blur-sm z-40 lg:hidden transition-opacity duration-300 ${
            isMobileMenuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
          onClick={() => setIsMobileMenuOpen(false)}
        />

        {/* Mobile Drawer */}
        <div
          className={`fixed inset-y-0 left-0 z-50 w-72 shadow-2xl transform transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] lg:hidden flex flex-col nex-sidebar-v2 ${
            isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="nex-sidebar-topbar">
            <div className="flex items-center gap-2">
              <div className="nex-topbar-logo-dot"></div>
              <span className="nex-topbar-brand">Nexmart</span>
            </div>
            <button
              type="button"
              aria-label="Close menu"
              className="nex-sidebar-toggle"
              onClick={() => setIsMobileMenuOpen(false)}
            >
              <i className="fas fa-times text-xs"></i>
            </button>
          </div>

          <SidebarContent
            currentRole={currentRole}
            pathname={pathname}
            onLinkClick={() => setIsMobileMenuOpen(false)}
          />
        </div>

        {/* Main Content Area */}
        <div className="nex-content-area min-w-0 w-full">
          <div className="nex-content-container min-w-0 w-full">
            <div className="flex items-center justify-between nex-account-title mb-4 sm:mb-6 gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="text-xl sm:text-3xl font-extrabold leading-tight text-[var(--title-color)] tracking-tight">Dasbor Keuangan</h2>
                <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-0.5 hidden sm:block">Kelola dan tinjau keuangan keluarga Anda</p>
              </div>
              <button
                type="button"
                aria-label="Toggle mobile menu"
                className="lg:hidden flex items-center gap-2 rounded-xl border border-gray-200/80 dark:border-gray-700 bg-white/90 dark:bg-[#131c2e]/90 backdrop-blur-md px-3.5 py-2 text-xs sm:text-sm font-bold text-gray-700 dark:text-gray-200 shadow-sm transition-all hover:bg-gray-50 dark:hover:bg-gray-700/40 hover:text-[var(--theme-color)] active:scale-95 shrink-0"
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              >
                <i className={`fas ${isMobileMenuOpen ? 'fa-times' : 'fa-bars'} text-sm text-[var(--theme-color)]`}></i>
                <span>{isMobileMenuOpen ? 'Tutup' : 'Menu'}</span>
              </button>
            </div>
            <div key={pathname} className="nex-content nex-page-view min-w-0 w-full">{children}</div>
          </div>
        </div>

      </div>
    </section>
  );
};

export default AccountSection;
