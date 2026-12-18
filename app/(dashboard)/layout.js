'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/providers/AuthProvider';
import { AppShell } from '@/components/layout/AppShell';

export default function DashboardLayout({ children }) {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#070b14]">
        <div className="text-center space-y-2.5">
          <div className="h-7 w-7 mx-auto animate-spin rounded-full border-2 border-emerald-400 border-t-transparent" />
          <div className="text-xs font-medium text-slate-400">
            Verifying Context Fabric owner boundary...
          </div>
        </div>
      </div>
    );
  }

  return <AppShell>{children}</AppShell>;
}
