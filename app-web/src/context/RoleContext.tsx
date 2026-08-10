// app-web/src/context/RoleContext.tsx
'use client';

import React, { createContext, useContext, useState, ReactNode } from 'react';
import { useSession } from 'next-auth/react';

type Role = 'SUPER_ADMIN' | 'ADMIN' | 'MEMBER';

interface RoleContextType {
  currentRole: Role;
  setRole: (role: Role) => void;
}

const RoleContext = createContext<RoleContextType | undefined>(undefined);

export const RoleProvider = ({ children }: { children: ReactNode }) => {
  const { data: session } = useSession();
  const sessionRole = (session?.user?.role as Role) || 'MEMBER';
  const [manualRole, setManualRole] = useState<Role | null>(null);

  const currentRole: Role = manualRole || sessionRole;

  const setRole = (role: Role) => {
    setManualRole(role);
  };

  return (
    <RoleContext.Provider value={{ currentRole, setRole }}>
      {children}
    </RoleContext.Provider>
  );
};

export const useRole = () => {
  const context = useContext(RoleContext);
  if (context === undefined) {
    throw new Error('useRole must be used within a RoleProvider');
  }
  return context;
};
