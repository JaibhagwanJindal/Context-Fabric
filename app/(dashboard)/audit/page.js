'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ShieldCheck, RefreshCw, Filter } from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { EventStatusBadge } from '@/components/security/StatusBadge';

export default function AuditPage() {
  const { apiFetch } = useAuth();
  const [events, setEvents] = useState([]);
  const [filterMode, setFilterMode] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch('/api/audit?limit=150');
      setEvents(res.events || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const filtered = useMemo(() => {
    if (filterMode === 'denied') return events.filter((e) => e.allowed === false);
    if (filterMode === 'allowed') return events.filter((e) => e.allowed !== false);
    return events;
  }, [events, filterMode]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-100">
            Activity &amp; Security Audit
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Immutable audit trail of context lifecycle, locked sessions, imports/exports, authorized retrievals, denied probes, and promotions.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-md border border-slate-800 bg-[#0c1322] p-0.5 text-xs">
            {[
              { id: 'all', label: `All (${events.length})` },
              {
                id: 'denied',
                label: `Denied (${events.filter((e) => !e.allowed).length})`,
              },
              {
                id: 'allowed',
                label: `Allowed (${events.filter((e) => e.allowed).length})`,
              },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilterMode(tab.id)}
                className={`rounded px-2.5 py-1 font-medium transition-colors ${
                  filterMode === tab.id
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <button
            onClick={loadEvents}
            className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-[#0c1322] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-rose-500/40 bg-rose-950/50 px-4 py-2.5 text-xs text-rose-200">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-slate-800 bg-[#0c1322] shadow-sm overflow-hidden">
        <div className="border-b border-slate-800 px-4 py-3 flex items-center justify-between text-xs text-slate-400">
          <span className="font-semibold text-slate-100 flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            Recorded Security &amp; Lifecycle Events
          </span>
          <span className="flex items-center gap-1 text-[11px]">
            <Filter className="h-3 w-3" />
            Showing {filtered.length} events
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-800 text-xs">
            <thead className="bg-[#080d18] text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-2.5">Timestamp</th>
                <th className="px-4 py-2.5">Event</th>
                <th className="px-4 py-2.5">Source / Target Context</th>
                <th className="px-4 py-2.5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {loading ? (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-slate-400">
                    Loading audit events...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-slate-400">
                    No matching audit events recorded.
                  </td>
                </tr>
              ) : (
                filtered.map((evt) => (
                  <tr key={evt.id} className="hover:bg-slate-900/40">
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                      {new Date(evt.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <EventStatusBadge allowed={evt.allowed} eventType={evt.eventType} />
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-emerald-300">
                      <div>{evt.contextPath || '—'}</div>
                      {evt.targetContextPath && (
                        <div className="text-slate-400">
                          target: {evt.targetContextPath}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-300 max-w-md">
                      {evt.reason}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
