// app-web/src/app/dashboard/layout.tsx
import React from 'react';
import Header from '@/components/ui/Header';
import AccountSection from '@/components/ui/AccountSection';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="nex-shell">
      <Header />
      <AccountSection>{children}</AccountSection>
    </div>
  );
}
