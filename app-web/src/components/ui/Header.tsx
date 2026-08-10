// app-web/src/components/ui/Header.tsx
'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { signOut, useSession } from 'next-auth/react';
import GlobalSearchModal from './GlobalSearchModal';
import { useTheme } from '@/context/ThemeContext';

const Header = () => {
  const { data: session } = useSession();
  const { theme, toggleTheme } = useTheme();
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  const user = session?.user;
  const name = user?.name || 'User';
  const email = user?.email || '';
  const role = user?.role || 'MEMBER';
  const image = user?.image || '';

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  const initials = (name || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="nex-header">
      <div className="nex-header-inner">
        {/* Logo */}
        <Link href="/dashboard" className="nex-header-logo">
          <div className="nex-header-logo-mark">
            <i className="fas fa-coins"></i>
          </div>
          <div className="nex-header-logo-text">
            <span className="nex-logo-name">Nexmart</span>
            <span className="nex-logo-sub">Finance</span>
          </div>
        </Link>

{/* Center search hint */}
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="nex-header-search hidden md:flex cursor-pointer"
          >
            <i className="fas fa-search text-gray-400 dark:text-gray-500 text-sm"></i>
            <span className="text-sm text-gray-400 dark:text-gray-500">Cari transaksi, kantong...</span>
            <kbd className="nex-kbd">⌘K</kbd>
          </button>

          {/* Right Actions */}
          <div className="nex-header-actions">
            {/* Role Badge */}
            <div className="nex-role-switch">
              <i className="fas fa-user-shield text-xs text-gray-400 dark:text-gray-500"></i>
              <span className="nex-role-select inline-block">{role}</span>
            </div>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="nex-header-icon-btn relative"
              aria-label="Toggle theme"
              title={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
            >
              <i className={`fas ${theme === 'dark' ? 'fa-sun' : 'fa-moon'} text-sm`}></i>
            </button>

            {/* Notification Bell */}
            <button
              type="button"
              className="nex-header-icon-btn relative"
              onClick={() => setNotifOpen(!notifOpen)}
              aria-label="Notifications"
            >
              <i className="fas fa-bell text-gray-500 dark:text-gray-400"></i>
              <span className="nex-notif-dot"></span>
            </button>

            {/* Divider */}
            <div className="h-6 w-px bg-gray-200 dark:bg-gray-700 hidden sm:block"></div>

            {/* User Profile */}
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                className="nex-header-user"
                onClick={() => setProfileOpen(!profileOpen)}
              >
                <div className="nex-header-avatar">
                  {image ? (
                    <Image src={image} alt="User avatar" width={34} height={34} className="rounded-full object-cover" />
                  ) : (
                    <span className="w-[34px] h-[34px] rounded-full flex items-center justify-center text-xs font-extrabold text-white bg-[var(--theme-color)]">
                      {initials}
                    </span>
                  )}
                  <span className="nex-header-avatar-status"></span>
                </div>
                <div className="hidden sm:block text-left">
                  <p className="nex-header-user-name">{name}</p>
                  <p className="nex-header-user-role">{role}</p>
                </div>
                <i className="fas fa-chevron-down text-[10px] text-gray-400 dark:text-gray-500 hidden sm:block"></i>
              </button>

              {profileOpen && (
                <div className="absolute right-0 top-full mt-2 w-56 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#131c2e] shadow-xl z-50 py-2">
                  <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-700/60">
                    <p className="text-sm font-extrabold text-gray-800 dark:text-gray-100 truncate">{name}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{email || role}</p>
                  </div>
                  <Link
                    href="/dashboard/settings"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700/40 hover:text-[var(--theme-color)]"
                  >
                    <i className="fas fa-user-cog text-xs w-4 text-center"></i>
                    Pengaturan Profil
                  </Link>
                  <button
                    type="button"
                    onClick={() => signOut({ callbackUrl: '/login' })}
                    className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10"
                  >
                    <i className="fas fa-sign-out-alt text-xs w-4 text-center"></i>
                    Keluar (Logout)
                  </button>
                </div>
              )}
            </div>
          </div>
      </div>

      <GlobalSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </header>
  );
};

export default Header;
