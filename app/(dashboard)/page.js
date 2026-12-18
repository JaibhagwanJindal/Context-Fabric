'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  FolderTree,
  Lock,
  ShieldAlert,
  ArrowUpRight,
  UserCheck,
  Activity,
  Sparkles,
  RefreshCw,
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
      <div className="space-y-4">
        <div className="h-8 w-48 rounded bg-slate-200 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-24 rounded-lg bg-white border border-slate-200 animate-pulse" />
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
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-navy-900">
            Infrastructure Overview
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Live telemetry from your Context Fabric directory, active Context Locks, and authorization boundaries.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {metrics.totalContexts === 0 && (
            <button
              onClick={handleSeedDemo}
              disabled={seeding}
              className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {seeding ? 'Seeding...' : 'Seed Demo Hierarchy'}
            </button>
          )}
          <button
            onClick={loadOverview}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      {/* Real Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <MetricCard
          label="Total Contexts"
          value={metrics.totalContexts}
          sub={`${metrics.totalEntries} stored entries`}
          icon={FolderTree}
          accent="indigo"
        />
        <MetricCard
          label="Active Identity"
          value={data?.owner?.displayName?.split(' ')[0] || 'Owner'}
          sub={data?.owner?.email || ''}
          icon={UserCheck}
          accent="teal"
          isText
        />
        <MetricCard
          label="Active Context Sessions"
          value={metrics.activeSessions}
          sub="Server-bound locks"
          icon={Lock}
          accent="indigo"
        />
        <MetricCard
          label="Context Isolation Events"
          value={metrics.isolationEvents}
          sub="Denied cross-context reads"
          icon={ShieldAlert}
          accent={metrics.isolationEvents > 0 ? 'rose' : 'slate'}
        />
        <MetricCard
          label="Pending Promotions"
          value={metrics.pendingPromotions}
          sub="Awaiting owner review"
          icon={ArrowUpRight}
          accent="amber"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Active Context Sessions + Critical Demo Shortcuts */}
        <div className="space-y-6">
          <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <h2 className="text-sm font-semibold text-navy-900 flex items-center gap-2">
                <Lock className="h-4 w-4 text-indigo-600" />
                Active Context Lock Sessions
              </h2>
              <Link
                href="/lock"
                className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
              >
                Manage
              </Link>
            </div>
            <div className="divide-y divide-slate-100">
              {(data?.activeSessions || []).length === 0 ? (
                <div className="p-4 text-xs text-slate-500">
                  No active Context Lock sessions. Create one in Context Lock or AI Context Chat.
                </div>
              ) : (
                data.activeSessions.map((sess) => (
                  <div key={sess.id} className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-navy-900 truncate">
                        {sess.label}
                      </div>
                      <div className="font-mono text-[11px] text-indigo-700 mt-0.5 truncate">
                        {sess.lockedContextPath}
                      </div>
                    </div>
                    <Link
                      href={`/chat?sessionId=${encodeURIComponent(sess.id)}`}
                      className="shrink-0 rounded border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      Open Chat
                    </Link>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-lg border border-indigo-200 bg-indigo-50/60 p-4 space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-indigo-800">
              Critical Live Demo Playbook
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">
              Verify server-side Context Lock live with <strong>Client A</strong> (Project Aurora, ₹5 lakh) and <strong>Client B</strong> (Project Beacon, ₹8 lakh).
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Link
                href="/chat"
                className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
              >
                Launch Gemini Demo
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/promotions"
                className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-white px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-50"
              >
                Review Promotions
              </Link>
            </div>
          </div>
        </div>

        {/* Recent Activity Feed */}
        <div className="lg:col-span-2 rounded-lg border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <h2 className="text-sm font-semibold text-navy-900 flex items-center gap-2">
              <Activity className="h-4 w-4 text-teal-600" />
              Recent Authorization & Context Activity
            </h2>
            <Link
              href="/audit"
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              Full Audit Log
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {(data?.recentActivity || []).length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No audit events recorded yet.
              </div>
            ) : (
              data.recentActivity.map((evt) => (
                <div
                  key={evt.id}
                  className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <EventStatusBadge allowed={evt.allowed} eventType={evt.eventType} />
                      {evt.contextPath && (
                        <span className="font-mono text-[11px] text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                          {evt.contextPath}
                        </span>
                      )}
                      {evt.targetContextPath && (
                        <span className="font-mono text-[11px] text-slate-500">
                          → {evt.targetContextPath}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-700">{evt.reason}</p>
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 shrink-0">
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

function MetricCard({ label, value, sub, icon: Icon, accent, isText = false }) {
  const accentStyles = {
    indigo: 'text-indigo-600 bg-indigo-50 border-indigo-100',
    teal: 'text-teal-600 bg-teal-50 border-teal-100',
    rose: 'text-rose-600 bg-rose-50 border-rose-100',
    amber: 'text-amber-600 bg-amber-50 border-amber-100',
    slate: 'text-slate-600 bg-slate-100 border-slate-200',
  };

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-500">{label}</span>
        <span className={`rounded-md border p-1.5 ${accentStyles[accent] || accentStyles.slate}`}>
          <Icon className="h-3.5 w-3.5" />
        </span>
      </div>
      <div
        className={`mt-2 font-semibold tracking-tight text-navy-900 ${
          isText ? 'text-lg truncate' : 'text-2xl'
        }`}
      >
        {value}
      </div>
      <div className="mt-1 text-[11px] text-slate-500 truncate">{sub}</div>
    </div>
  );
}
