// app-web/src/app/dashboard/layout.tsx
import React from 'react';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import Header from '@/components/ui/Header';
import AccountSection from '@/components/ui/AccountSection';

export const dynamic = 'force-dynamic';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  return (
    <div className="nex-shell">
      <Header />
      <AccountSection>{children}</AccountSection>
    </div>
  );
}
