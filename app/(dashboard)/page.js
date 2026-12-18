'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  FolderTree,
  FileText,
  Upload,
  Download,
  MessageSquareCode,
  ShieldAlert,
  ArrowUpRight,
  Activity,
  Sparkles,
  RefreshCw,
  Plus,
  Lock,
} from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { EventStatusBadge } from '@/components/security/StatusBadge';

export default function OverviewPage() {
  const { apiFetch } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [error, setError] = useState('');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch('/api/overview');
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleSeedDemo = async () => {
    setSeeding(true);
    try {
      await apiFetch('/api/seed', { method: 'POST', body: JSON.stringify({}) });
      await loadOverview();
    } catch (err) {
      setError(err.message);
    } finally {
      setSeeding(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="h-28 rounded-xl bg-[#0d1424] border border-slate-800 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="h-24 rounded-lg bg-[#0d1424] border border-slate-800 animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  const metrics = data?.metrics || {
    totalContexts: 0,
    totalEntries: 0,
    activeSessions: 0,
    isolationEvents: 0,
    pendingPromotions: 0,
    totalImports: 0,
    importedConversations: 0,
  };

  const recentConversations = data?.recentConversations || [];
  const recentImports = data?.recentImports || [];
  const recentActivity = data?.recentActivity || [];

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="rounded-xl border border-slate-800 bg-gradient-to-r from-[#0c1526] via-[#0b1b26] to-[#0a211f] p-5 sm:p-6 shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-950/60 px-2.5 py-0.5 text-[11px] font-mono text-emerald-300">
              <Lock className="h-3 w-3" />
              YOUR CONTEXT. YOUR CONTROL.
            </div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-100">
              Context Fabric Overview
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
              Portable human-owned context infrastructure. Organise hierarchical knowledge, import AI history, chat inside server-enforced Context Locks, and export anywhere.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {metrics.totalContexts === 0 && (
              <button
                onClick={handleSeedDemo}
                disabled={seeding}
                className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-950/60 px-3 py-2 text-xs font-medium text-amber-200 hover:bg-amber-900/60 disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {seeding ? 'Seeding...' : 'Seed Demo Hierarchy'}
              </button>
            )}
            <Link
              href="/import"
              className="inline-flex items-center gap-1.5 rounded-md border border-teal-600/50 bg-teal-950/60 px-3 py-2 text-xs font-medium text-teal-200 hover:bg-teal-900/70 transition-colors"
            >
              <Upload className="h-3.5 w-3.5" />
              Quick Import
            </Link>
            <Link
              href="/explorer?new=1"
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#0d1424] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors"
            >
              <Plus className="h-3.5 w-3.5 text-emerald-400" />
              Create Context
            </Link>
            <Link
              href="/chat"
              className="inline-flex items-center gap-1.5 rounded-md bg-gradient-to-r from-teal-600 to-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:from-teal-500 hover:to-emerald-500 transition-all shadow-sm"
            >
              <MessageSquareCode className="h-3.5 w-3.5" />
              Open AI Workspace
            </Link>
            <button
              onClick={loadOverview}
              title="Refresh overview metrics"
              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-[#0d1424] p-2 text-xs text-slate-300 hover:bg-slate-800"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Real Telemetry Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <MetricCard
          label="Total Contexts"
          value={metrics.totalContexts}
          sub="Hierarchical owner folders"
          icon={FolderTree}
          accent="emerald"
        />
        <MetricCard
          label="Total Context Entries"
          value={metrics.totalEntries}
          sub={`${metrics.importedConversations} archived imports`}
          icon={FileText}
          accent="teal"
        />
        <MetricCard
          label="Recent Imports"
          value={metrics.totalImports}
          sub="Committed import batches"
          icon={Upload}
          accent="mint"
        />
        <MetricCard
          label="AI Workspace Sessions"
          value={metrics.activeSessions}
          sub={`${recentConversations.length} recent conversations`}
          icon={MessageSquareCode}
          accent="emerald"
        />
        <MetricCard
          label="Isolation Events"
          value={metrics.isolationEvents}
          sub={`${metrics.pendingPromotions} pending promotions`}
          icon={ShieldAlert}
          accent={metrics.isolationEvents > 0 ? 'rose' : 'slate'}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Conversations + Recent Imports */}
        <div className="lg:col-span-5 space-y-6">
          {/* Recent Conversations */}
          <div className="rounded-xl border border-slate-800 bg-[#0c1322] shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-200 flex items-center gap-2">
                <MessageSquareCode className="h-4 w-4 text-emerald-400" />
                Recent AI Workspace Conversations
              </h2>
              <Link
                href="/chat"
                className="text-xs font-medium text-emerald-300 hover:text-emerald-200"
              >
                Open Workspace
              </Link>
            </div>
            <div className="divide-y divide-slate-800/80">
              {recentConversations.length === 0 ? (
                <div className="p-5 text-xs text-slate-400">
                  No conversations yet. Start a context-locked session in AI Workspace.
                </div>
              ) : (
                recentConversations.map((sess) => (
                  <div key={sess.id} className="p-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-100 truncate">
                        {sess.label}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 text-[11px]">
                        <span className="font-mono text-emerald-300 truncate">
                          {sess.lockedContextPath}
                        </span>
                        <span className="text-slate-500">•</span>
                        <span className="text-slate-400">{sess.messageCount} msgs</span>
                      </div>
                    </div>
                    <Link
                      href={`/chat?sessionId=${encodeURIComponent(sess.id)}`}
                      className="shrink-0 rounded border border-slate-700 bg-[#080d18] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-emerald-500/40 hover:text-emerald-200"
                    >
                      Resume
                    </Link>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Recent Imports */}
          <div className="rounded-xl border border-slate-800 bg-[#0c1322] shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-200 flex items-center gap-2">
                <Upload className="h-4 w-4 text-teal-400" />
                Recent Imports
              </h2>
              <Link
                href="/import"
                className="text-xs font-medium text-emerald-300 hover:text-emerald-200"
              >
                Import Context
              </Link>
            </div>
            <div className="divide-y divide-slate-800/80">
              {recentImports.length === 0 ? (
                <div className="p-5 text-xs text-slate-400 space-y-2">
                  <div>No exports imported yet.</div>
                  <Link
                    href="/import"
                    className="inline-flex items-center gap-1 text-emerald-300 hover:text-emerald-200 font-medium"
                  >
                    Upload ChatGPT, JSON, or Markdown export
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              ) : (
                recentImports.map((imp) => (
                  <div key={imp.id} className="p-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-100 truncate">
                        {imp.fileName}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                        <span className="font-mono text-teal-300">{imp.sourcePlatform}</span> →{' '}
                        <span className="font-mono text-slate-300">
                          {imp.destinationContextPath}
                        </span>
                      </div>
                    </div>
                    <span className="shrink-0 rounded border border-slate-700 bg-[#080d18] px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                      +{imp.entryCount} entries
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Portable Export Quick Card */}
          <div className="rounded-xl border border-teal-800/50 bg-gradient-to-br from-[#0b1723] to-[#0a1d1c] p-4 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-emerald-200">
                Portable Context Export
              </div>
              <div className="text-[11px] text-slate-300 mt-0.5">
                Download authorized folders or entries as JSON or Markdown anytime.
              </div>
            </div>
            <Link
              href="/export"
              className="shrink-0 inline-flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-950/70 px-3 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-900/70"
            >
              <Download className="h-3.5 w-3.5" />
              Export
            </Link>
          </div>
        </div>

        {/* Recent Context Activity */}
        <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0c1322] shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-200 flex items-center gap-2">
              <Activity className="h-4 w-4 text-emerald-400" />
              Recent Context &amp; Authorization Activity
            </h2>
            <Link
              href="/audit"
              className="text-xs font-medium text-emerald-300 hover:text-emerald-200"
            >
              Full Audit Log
            </Link>
          </div>
          <div className="divide-y divide-slate-800/80">
            {recentActivity.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                No audit events recorded yet.
              </div>
            ) : (
              recentActivity.map((evt) => (
                <div
                  key={evt.id}
                  className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-900/40"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <EventStatusBadge allowed={evt.allowed} eventType={evt.eventType} />
                      {evt.contextPath && (
                        <span className="font-mono text-[11px] text-slate-300 bg-[#080d18] border border-slate-800 px-1.5 py-0.5 rounded">
                          {evt.contextPath}
                        </span>
                      )}
                      {evt.targetContextPath && (
                        <span className="font-mono text-[11px] text-slate-400">
                          → {evt.targetContextPath}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-300">{evt.reason}</p>
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 shrink-0">
                    {new Date(evt.createdAt).toLocaleTimeString()}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function MetricCard({ label, value, sub, icon: Icon, accent }) {
  const accentStyles = {
    emerald: 'text-emerald-400 bg-emerald-950/70 border-emerald-500/30',
    teal: 'text-teal-300 bg-teal-950/70 border-teal-500/30',
    mint: 'text-emerald-200 bg-emerald-900/40 border-emerald-400/30',
    rose: 'text-rose-400 bg-rose-950/70 border-rose-500/30',
    slate: 'text-slate-300 bg-slate-800/70 border-slate-700',
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0c1322] p-4 shadow-sm hover:border-slate-700 transition-colors">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-400">{label}</span>
        <span className={`rounded-md border p-1.5 ${accentStyles[accent] || accentStyles.slate}`}>
          <Icon className="h-3.5 w-3.5" />
        </span>
      </div>
      <div className="mt-2 text-2xl font-semibold tracking-tight text-slate-100">
        {value}
      </div>
      <div className="mt-1 text-[11px] text-slate-400 truncate">{sub}</div>
    </div>
  );
}
