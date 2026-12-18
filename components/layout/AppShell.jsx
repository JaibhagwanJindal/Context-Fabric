'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  FolderTree,
  Lock,
  MessageSquareCode,
  ArrowUpRight,
  ShieldCheck,
  Settings,
  LogOut,
  Menu,
  X,
  Database,
  AlertTriangle,
  Cpu,
} from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';

const NAV_ITEMS = [
  { href: '/', label: 'Overview', icon: LayoutDashboard },
  { href: '/explorer', label: 'Context Explorer', icon: FolderTree },
  { href: '/lock', label: 'Context Lock', icon: Lock },
  { href: '/chat', label: 'AI Context Chat', icon: MessageSquareCode },
  { href: '/promotions', label: 'Context Promotion', icon: ArrowUpRight },
  { href: '/audit', label: 'Activity & Audit', icon: ShieldCheck },
  { href: '/settings', label: 'Settings', icon: Settings },
];

export function AppShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, system, signOut, signInDemo } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSignOut = async () => {
    await signOut();
    router.push('/login');
  };

  const isDemoStorage = system?.storageMode === 'demo';

  const SidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      <div className="flex items-center gap-2.5 px-5 py-4 border-b border-slate-200">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy-900 text-white shadow-sm">
          <Lock className="h-4 w-4 text-teal-300" />
        </div>
        <div>
          <div className="text-sm font-semibold tracking-tight text-navy-900">
            Context Fabric
          </div>
          <div className="text-[11px] font-medium text-slate-500">
            Human-Owned Context Core
          </div>
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === '/'
              ? pathname === '/'
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                active
                  ? 'bg-indigo-50 text-indigo-700 border border-indigo-200/70'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-navy-900 border border-transparent'
              }`}
            >
              <Icon
                className={`h-4 w-4 ${active ? 'text-indigo-600' : 'text-slate-400'}`}
              />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 p-4 space-y-3">
        <div className="rounded-md border border-slate-200 bg-slate-50 p-2.5 text-xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-slate-500 flex items-center gap-1">
              <Database className="h-3.5 w-3.5" />
              Storage
            </span>
            <span
              className={`font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded ${
                isDemoStorage
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-teal-100 text-teal-800'
              }`}
            >
              {isDemoStorage ? 'DEMO MODE' : 'FIRESTORE'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500 flex items-center gap-1">
              <Cpu className="h-3.5 w-3.5" />
              Gemini
            </span>
            <span className="font-mono text-[11px] text-slate-700 truncate max-w-[125px]">
              {system?.geminiModel || 'gemini-2.5-flash'}
            </span>
          </div>
        </div>

        {user && (
          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-navy-900">
                {user.displayName}
              </div>
              <div className="truncate text-[11px] text-slate-500">{user.email}</div>
            </div>
            <button
              onClick={handleSignOut}
              title="Sign out"
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-64 max-w-full bg-white h-full shadow-xl">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3 rounded p-1 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
            {SidebarContent}
          </div>
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur px-4 sm:px-6 py-3">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileOpen(true)}
                className="lg:hidden rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="font-medium text-navy-900">Owner Boundary:</span>
                <span className="font-mono bg-slate-100 border border-slate-200 rounded px-2 py-0.5 text-slate-700">
                  {user?.uid || 'unauthenticated'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              {isDemoStorage && user && (
                <button
                  onClick={() =>
                    signInDemo(
                      user.uid === 'owner-demo-1' ? 'owner-demo-2' : 'owner-demo-1'
                    )
                  }
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  title="Switch between Demo Owners to verify strict cross-owner isolation"
                >
                  Switch Demo Owner (
                  {user.uid === 'owner-demo-1' ? 'to External' : 'to Primary'})
                </button>
              )}
              <Link
                href="/chat"
                className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm hover:bg-indigo-700"
              >
                <Lock className="h-3.5 w-3.5" />
                Open Locked Chat
              </Link>
            </div>
          </div>
        </header>

        {isDemoStorage && (
          <div className="border-b border-amber-200 bg-amber-50/90 px-4 sm:px-6 py-2 text-xs text-amber-900 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
              <span>
                <strong>Local Demo Mode Active</strong> (cloud Firestore credentials not
                configured). All server-side Context Lock authorization, isolation, and
                promotion rules remain strictly enforced.
              </span>
            </div>
            <Link
              href="/settings"
              className="shrink-0 font-medium underline hover:text-amber-950"
            >
              Configure GCP
            </Link>
          </div>
        )}

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
