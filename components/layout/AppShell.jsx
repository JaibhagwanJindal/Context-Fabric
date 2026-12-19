'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  MessageSquareCode,
  FolderTree,
  Upload,
  Download,
  Lock,
  PlugZap,
  ShieldCheck,
  Settings,
  LogOut,
  Menu,
  X,
  Database,
  AlertTriangle,
  Cpu,
  ArrowUpRight,
} from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';

const NAV_ITEMS = [
  { href: '/', label: 'Overview', icon: LayoutDashboard },
  { href: '/chat', label: 'AI Workspace', icon: MessageSquareCode },
  { href: '/explorer', label: 'My Context', icon: FolderTree },
  { href: '/import', label: 'Import Context', icon: Upload },
  { href: '/export', label: 'Export Context', icon: Download },
  { href: '/lock', label: 'Context Lock', icon: Lock },
  { href: '/connections', label: 'Connections', icon: PlugZap },
  { href: '/audit', label: 'Activity & Audit', icon: ShieldCheck },
  { href: '/settings', label: 'Settings', icon: Settings },
];

export function AppShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, system, isDemoSession, signOut, signInDemo } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSignOut = async () => {
    await signOut();
    router.push('/login');
  };

  const isLocalDemoStorage = system?.storageMode === 'demo';
  const showDemoIndicator = Boolean(isDemoSession || isLocalDemoStorage);

  const SidebarContent = (
    <div className="flex h-full flex-col bg-[#0b111e] border-r border-slate-800/80">
      <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-800/80">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-teal-700 to-emerald-600 text-white shadow-sm ring-1 ring-emerald-400/30">
          <Lock className="h-4 w-4 text-emerald-100" />
        </div>
        <div className="min-w-0">
          <div className="text-sm font-semibold tracking-tight text-slate-100">
            Context Fabric
          </div>
          <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-300/80 truncate">
            Intelligence Needs Context
          </div>
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === '/'
              ? pathname === '/'
              : pathname === item.href ||
                pathname.startsWith(`${item.href}/`) ||
                (item.href === '/explorer' && pathname === '/promotions');
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                active
                  ? 'bg-emerald-950/60 text-emerald-200 border border-emerald-500/30 shadow-sm'
                  : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100 border border-transparent'
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  active ? 'text-emerald-400' : 'text-slate-500'
                }`}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}

        <div className="pt-3 mt-3 border-t border-slate-800/80">
          <Link
            href="/promotions"
            onClick={() => setMobileOpen(false)}
            className={`flex items-center justify-between rounded-md px-3 py-2 text-xs font-medium transition-colors ${
              pathname === '/promotions'
                ? 'bg-teal-950/60 text-teal-200 border border-teal-500/30'
                : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100 border border-transparent'
            }`}
          >
            <span className="flex items-center gap-2">
              <ArrowUpRight className="h-3.5 w-3.5 text-teal-400" />
              Promotion Queue
            </span>
            <span className="text-[10px] font-mono text-emerald-300/80">GOVERNED</span>
          </Link>
        </div>
      </nav>

      <div className="border-t border-slate-800/80 p-4 space-y-3 bg-[#090e19]">
        <div className="rounded-md border border-slate-800 bg-[#0d1424] p-2.5 text-xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-slate-400 flex items-center gap-1.5 text-[11px]">
              <Database className="h-3.5 w-3.5 text-slate-500" />
              Storage
            </span>
            <span
              className={`font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                showDemoIndicator
                  ? 'bg-amber-950/70 text-amber-300 border-amber-500/30'
                  : 'bg-emerald-950/70 text-emerald-300 border-emerald-500/30'
              }`}
            >
              {showDemoIndicator ? 'DEMO MODE' : 'FIRESTORE'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400 flex items-center gap-1.5 text-[11px]">
              <Cpu className="h-3.5 w-3.5 text-slate-500" />
              Model
            </span>
            <span className="font-mono text-[10px] text-emerald-300 truncate max-w-[130px]">
              {system?.geminiModel || 'gemini-3.5-flash-lite'}
            </span>
          </div>
        </div>

        {user && (
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-slate-100">
                {user.displayName}
              </div>
              <div className="truncate text-[11px] text-slate-400">{user.email}</div>
            </div>
            <button
              onClick={handleSignOut}
              title="Sign out"
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#070b14] text-slate-100">
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-64 max-w-full bg-[#0b111e] h-full shadow-2xl">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3 rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
            {SidebarContent}
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#080d18]/90 backdrop-blur px-4 sm:px-6 py-3">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setMobileOpen(true)}
                className="lg:hidden rounded-md border border-slate-800 bg-[#0d1424] p-1.5 text-slate-300 hover:bg-slate-800"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="flex items-center gap-2 text-xs text-slate-400 min-w-0">
                <span className="hidden sm:inline font-medium text-slate-300">
                  Owner Boundary:
                </span>
                <span className="font-mono bg-[#0d1424] border border-slate-800 rounded px-2 py-0.5 text-emerald-300 truncate">
                  {user?.uid || 'unauthenticated'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {showDemoIndicator && (
                <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-950/60 px-2 py-1 text-[10px] font-mono font-semibold text-amber-300">
                  DEMO MODE
                </span>
              )}
              {isLocalDemoStorage && user && (
                <button
                  onClick={() =>
                    signInDemo(
                      user.uid === 'owner-demo-1' ? 'owner-demo-2' : 'owner-demo-1'
                    )
                  }
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#0d1424] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors"
                  title="Switch between Demo Owners to verify strict cross-owner isolation"
                >
                  Switch Owner ({user.uid === 'owner-demo-1' ? 'to External' : 'to Primary'})
                </button>
              )}
              <Link
                href="/import"
                className="hidden md:inline-flex items-center gap-1.5 rounded-md border border-teal-700/60 bg-teal-950/50 px-3 py-1.5 text-xs font-medium text-teal-200 hover:bg-teal-900/60 transition-colors"
              >
                <Upload className="h-3.5 w-3.5" />
                Import
              </Link>
              <Link
                href="/chat"
                className="inline-flex items-center gap-1.5 rounded-md bg-gradient-to-r from-teal-600 to-emerald-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm hover:from-teal-500 hover:to-emerald-500 transition-all"
              >
                <Lock className="h-3.5 w-3.5" />
                AI Workspace
              </Link>
            </div>
          </div>
        </header>

        {showDemoIndicator && (
          <div className="border-b border-amber-500/25 bg-amber-950/35 px-4 sm:px-6 py-2 text-xs text-amber-200/90 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
              <span>
                <strong className="text-amber-200">
                  {isLocalDemoStorage ? 'Local Demo Mode Active' : 'DEMO MODE — Isolated Sandbox'}
                </strong>{' '}
                {isLocalDemoStorage
                  ? '(cloud Firestore credentials not configured). Server-side Context Lock, isolation, import/export boundaries, and promotion rules remain strictly enforced.'
                  : 'Demo data is physically separated from real user accounts while full server-side Context Lock, import/export boundaries, and promotion rules remain strictly enforced.'}
              </span>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <Link
                href="/settings"
                className="font-medium text-amber-200 underline hover:text-amber-100"
              >
                Reset / Info
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className="font-medium text-emerald-300 underline hover:text-emerald-200"
              >
                Sign in with real account
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
