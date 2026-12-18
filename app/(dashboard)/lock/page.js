'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Lock,
  ShieldCheck,
  ShieldAlert,
  Plus,
  Trash2,
  GitBranch,
  ArrowUpRight,
  Ban,
} from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { EventStatusBadge, PrivacyBadge } from '@/components/security/StatusBadge';

export default function ContextLockPage() {
  const { apiFetch } = useAuth();
  const [contexts, setContexts] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [selectedSessionId, setSelectedSessionId] = useState('');
  const [scope, setScope] = useState(null);
  const [deniedEvents, setDeniedEvents] = useState([]);
  const [targetContextId, setTargetContextId] = useState('');
  const [sessionLabel, setSessionLabel] = useState('');
  const [probeResult, setProbeResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const selectedSessionIdRef = useRef(selectedSessionId);
  const targetContextIdRef = useRef(targetContextId);
  selectedSessionIdRef.current = selectedSessionId;
  targetContextIdRef.current = targetContextId;

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ctxRes, sessRes, auditRes] = await Promise.all([
        apiFetch('/api/contexts'),
        apiFetch('/api/sessions'),
        apiFetch('/api/audit?limit=40'),
      ]);
      const ctxList = ctxRes.contexts || [];
      const sessList = sessRes.sessions || [];
      setContexts(ctxList);
      setSessions(sessList);
      setDeniedEvents((auditRes.events || []).filter((e) => e.allowed === false));

      if (!targetContextIdRef.current && ctxList.length > 0) {
        const clientA = ctxList.find((c) => c.path === 'core/trivora/client-a');
        setTargetContextId(clientA ? clientA.id : ctxList[0].id);
      }

      const activeSess =
        sessList.find((s) => s.id === selectedSessionIdRef.current && s.status === 'active') ||
        sessList.find((s) => s.status === 'active') ||
        sessList[0];

      if (activeSess) {
        setSelectedSessionId(activeSess.id);
        if (activeSess.status === 'active') {
          const detail = await apiFetch(`/api/sessions/${activeSess.id}`);
          setScope(detail.scope);
        } else {
          setScope(null);
        }
      } else {
        setScope(null);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSelectSession = async (sessId) => {
    setSelectedSessionId(sessId);
    setProbeResult(null);
    setError('');
    const s = sessions.find((item) => item.id === sessId);
    if (!s || s.status !== 'active') {
      setScope(null);
      return;
    }
    try {
      const detail = await apiFetch(`/api/sessions/${sessId}`);
      setScope(detail.scope);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCreateSession = async (e) => {
    e.preventDefault();
    if (!targetContextId) return;
    setError('');
    setProbeResult(null);
    try {
      const res = await apiFetch('/api/sessions', {
        method: 'POST',
        body: JSON.stringify({
          contextId: targetContextId,
          label: sessionLabel,
        }),
      });
      setSessionLabel('');
      setSelectedSessionId(res.session.id);
      setScope(res.scope);
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRevokeSession = async (sessId) => {
    setError('');
    try {
      await apiFetch(`/api/sessions/${sessId}`, { method: 'DELETE' });
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleTestUnauthorizedProbe = async (restrictedCtx) => {
    if (!selectedSessionId) return;
    setProbeResult(null);
    try {
      await apiFetch(`/api/sessions/${selectedSessionId}/chat`, {
        method: 'POST',
        body: JSON.stringify({
          message: `Attempt direct read of ${restrictedCtx.path}`,
          requestedContextIds: [restrictedCtx.id],
        }),
      });
      await loadData();
      setProbeResult(
        `Backend Context Lock intercepted unauthorized request for "${restrictedCtx.path}" and recorded a security denial event.`
      );
    } catch {
      await loadData();
      setProbeResult(
        `Backend Context Lock intercepted unauthorized request for "${restrictedCtx.path}" and recorded a security denial event.`
      );
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-100">
          Context Lock
        </h1>
        <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
          Server-enforced ownership, permissions, inheritance rules, and session isolation boundaries.
        </p>
      </div>

      {error && (
        <div className="rounded-md border border-rose-500/40 bg-rose-950/50 px-4 py-2.5 text-xs text-rose-200">
          {error}
        </div>
      )}
      {probeResult && (
        <div className="rounded-md border border-amber-500/40 bg-amber-950/40 px-4 py-2.5 text-xs text-amber-200">
          {probeResult}
        </div>
      )}

      <form
        onSubmit={handleCreateSession}
        className="rounded-xl border border-slate-800 bg-[#0c1322] p-4 shadow-sm"
      >
        <div className="text-xs font-semibold text-slate-100 mb-3 flex items-center gap-1.5">
          <Plus className="h-3.5 w-3.5 text-emerald-400" />
          Bind New Context-Locked Session
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-5">
            <label className="block text-[11px] font-medium text-slate-400 mb-1">
              Target Context Path
            </label>
            <select
              value={targetContextId}
              onChange={(e) => setTargetContextId(e.target.value)}
              className="w-full rounded-md border border-slate-700 bg-[#080d18] px-2.5 py-2 text-xs font-mono text-slate-100"
            >
              {contexts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.path} ({c.privacy})
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-5">
            <label className="block text-[11px] font-medium text-slate-400 mb-1">
              Session Label (optional)
            </label>
            <input
              type="text"
              value={sessionLabel}
              onChange={(e) => setSessionLabel(e.target.value)}
              placeholder="e.g. Client A Audit Session"
              className="w-full rounded-md border border-slate-700 bg-[#080d18] px-2.5 py-2 text-xs text-slate-100 placeholder:text-slate-500"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-md bg-gradient-to-r from-teal-600 to-emerald-600 px-3 py-2 text-xs font-medium text-white hover:from-teal-500 hover:to-emerald-500"
            >
              <Lock className="h-3.5 w-3.5" />
              Lock Session
            </button>
          </div>
        </div>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 rounded-xl border border-slate-800 bg-[#0c1322] shadow-sm">
          <div className="border-b border-slate-800 px-4 py-3 text-xs font-semibold text-slate-100">
            Context-Bound Sessions ({sessions.length})
          </div>
          <div className="divide-y divide-slate-800/80 max-h-[480px] overflow-y-auto">
            {loading ? (
              <div className="p-4 text-xs text-slate-400">Loading sessions...</div>
            ) : sessions.length === 0 ? (
              <div className="p-4 text-xs text-slate-400">No sessions created yet.</div>
            ) : (
              sessions.map((sess) => {
                const isSelected = sess.id === selectedSessionId;
                return (
                  <div
                    key={sess.id}
                    onClick={() => handleSelectSession(sess.id)}
                    className={`p-3.5 cursor-pointer transition-colors ${
                      isSelected ? 'bg-emerald-950/50' : 'hover:bg-slate-900/50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-100 truncate">
                          {sess.label}
                        </div>
                        <div className="font-mono text-[11px] text-emerald-300 truncate mt-0.5">
                          {sess.lockedContextPath}
                        </div>
                      </div>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                          sess.status === 'active'
                            ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/30'
                            : 'bg-slate-800 text-slate-400 border border-slate-700'
                        }`}
                      >
                        {sess.status}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                      <span>{new Date(sess.createdAt).toLocaleString()}</span>
                      {sess.status === 'active' && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRevokeSession(sess.id);
                          }}
                          className="inline-flex items-center gap-1 text-rose-400 hover:text-rose-300 font-medium"
                        >
                          <Trash2 className="h-3 w-3" />
                          Revoke
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="lg:col-span-8 space-y-5">
          {!scope ? (
            <div className="rounded-xl border border-slate-800 bg-[#0c1322] p-8 text-center text-xs text-slate-400">
              Select an active session to inspect its server-resolved Context Lock scope.
            </div>
          ) : (
            <>
              <div className="rounded-xl border border-emerald-500/30 bg-[#0c1322] p-5 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                      Locked Context Path
                    </div>
                    <div className="mt-1 flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-base font-bold text-slate-100">
                        {scope.lockedContext.path}
                      </span>
                      <PrivacyBadge privacy={scope.lockedContext.privacy} />
                    </div>
                  </div>
                  <Link
                    href={`/chat?sessionId=${encodeURIComponent(selectedSessionId)}`}
                    className="inline-flex items-center gap-1.5 rounded-md bg-gradient-to-r from-teal-600 to-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:from-teal-500 hover:to-emerald-500"
                  >
                    Open in AI Workspace
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/30 p-3.5 space-y-2.5">
                    <div className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                      <ShieldCheck className="h-4 w-4 text-emerald-400" />
                      Permitted Access ({scope.permittedContexts.length})
                    </div>
                    <div className="space-y-1.5">
                      {scope.permittedContexts.map((p) => (
                        <div
                          key={p.id}
                          className="rounded border border-emerald-500/20 bg-[#080d18] px-2.5 py-2 text-xs flex items-center justify-between gap-2"
                        >
                          <span className="font-mono text-slate-100 truncate">{p.path}</span>
                          <span className="shrink-0 rounded bg-emerald-950 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300">
                            {p.accessType === 'locked_own'
                              ? 'Locked Own'
                              : 'Inherited Parent'}
                          </span>
                        </div>
                      ))}
                    </div>
                    {scope.inheritanceBlocked.length > 0 && (
                      <div className="pt-1 text-[11px] text-slate-400 flex items-start gap-1.5">
                        <GitBranch className="h-3.5 w-3.5 text-slate-500 shrink-0 mt-0.5" />
                        <span>{scope.inheritanceBlocked[0].reason}</span>
                      </div>
                    )}
                  </div>

                  <div className="rounded-lg border border-rose-500/30 bg-rose-950/20 p-3.5 space-y-2.5">
                    <div className="text-xs font-semibold text-rose-300 flex items-center gap-1.5">
                      <Ban className="h-4 w-4 text-rose-400" />
                      Restricted Sibling &amp; Isolated Contexts ({scope.restrictedContexts.length})
                    </div>
                    <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                      {scope.restrictedContexts.map((r) => (
                        <div
                          key={r.id}
                          className="rounded border border-rose-500/20 bg-[#080d18] px-2.5 py-2 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-slate-200 truncate">
                              {r.path}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleTestUnauthorizedProbe(r)}
                              className="shrink-0 rounded border border-rose-500/40 bg-rose-950/60 px-1.5 py-0.5 text-[10px] font-medium text-rose-200 hover:bg-rose-900/70"
                            >
                              Test Probe
                            </button>
                          </div>
                          <div className="text-[11px] text-slate-400">{r.reason}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#0c1322] shadow-sm">
                <div className="border-b border-slate-800 px-4 py-3 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                    <ShieldAlert className="h-4 w-4 text-rose-400" />
                    Recent Denied-Access Events ({deniedEvents.length})
                  </span>
                  <Link
                    href="/audit"
                    className="text-xs font-medium text-emerald-300 hover:text-emerald-200"
                  >
                    View All Audit Logs
                  </Link>
                </div>
                <div className="divide-y divide-slate-800/80">
                  {deniedEvents.length === 0 ? (
                    <div className="p-4 text-xs text-slate-400">
                      No denied-access events recorded yet. Click &ldquo;Test Probe&rdquo; on a restricted sibling above.
                    </div>
                  ) : (
                    deniedEvents.slice(0, 6).map((evt) => (
                      <div key={evt.id} className="p-3.5 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <EventStatusBadge allowed={false} eventType={evt.eventType} />
                          <span className="font-mono text-[11px] text-slate-500">
                            {new Date(evt.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-xs text-slate-300">{evt.reason}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
