'use client';

import React, { useState } from 'react';
import { Database, Cpu, ShieldCheck, Sparkles, RotateCcw } from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';

export default function SettingsPage() {
  const { user, system, isDemoSession, apiFetch, refreshAuth } = useAuth();
  const [seeding, setSeeding] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleSeed = async (options = {}) => {
    setSeeding(true);
    setMessage('');
    setError('');
    try {
      const res = await apiFetch('/api/seed', {
        method: 'POST',
        body: JSON.stringify(options),
      });
      setMessage(
        res.reset
          ? `Demo workspace reset cleanly (${res.contextCount} contexts and ${res.entryCount} entries restored).`
          : res.seeded
            ? `Seeded ${res.contextCount} contexts and ${res.entryCount} entries.`
            : `Workspace already contains ${res.contextCount} contexts.`
      );
      await refreshAuth();
    } catch (err) {
      setError(err.message);
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-100">
          Settings &amp; Environment Diagnostics
        </h1>
        <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
          Live server runtime configuration for Firestore, Firebase Authentication, Gemini API, and Google Cloud Logging.
        </p>
      </div>

      {message && (
        <div className="rounded-md border border-emerald-500/40 bg-emerald-950/50 px-4 py-2.5 text-xs text-emerald-200">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-md border border-rose-500/40 bg-rose-950/50 px-4 py-2.5 text-xs text-rose-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-800 bg-[#0c1322] p-5 shadow-sm space-y-4">
          <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <Database className="h-4 w-4 text-emerald-400" />
            Persistence &amp; Auth Configuration
          </h2>
          <dl className="divide-y divide-slate-800 text-xs">
            <ConfigRow
              label="Session Boundary"
              value={isDemoSession ? 'ISOLATED DEMO SANDBOX' : 'PRODUCTION OWNER'}
              badge={isDemoSession ? 'amber' : 'emerald'}
            />
            <ConfigRow
              label="Active Storage Mode"
              value={
                isDemoSession
                  ? system?.storageMode === 'firestore'
                    ? 'DEMO SANDBOX (ISOLATED)'
                    : 'LOCAL DEMO'
                  : system?.storageMode?.toUpperCase() || 'UNKNOWN'
              }
              badge={isDemoSession || system?.storageMode !== 'firestore' ? 'amber' : 'emerald'}
            />
            <ConfigRow
              label="Firebase Admin / Firestore"
              value={system?.firestoreConfigured ? 'Configured' : 'Not Configured'}
              badge={system?.firestoreConfigured ? 'emerald' : 'slate'}
            />
            <ConfigRow
              label="Firebase Web Auth"
              value={system?.firebaseClientConfigured ? 'Configured' : 'Not Configured'}
              badge={system?.firebaseClientConfigured ? 'emerald' : 'slate'}
            />
            <ConfigRow
              label="Runtime Environment"
              value={system?.environment === 'cloud-run' ? 'Google Cloud Run' : 'Local Node.js'}
            />
            <ConfigRow
              label="Cloud Logging"
              value={system?.cloudLoggingEnabled ? 'Enabled (JSON stdout)' : 'Security warnings only'}
            />
          </dl>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0c1322] p-5 shadow-sm space-y-4">
          <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <Cpu className="h-4 w-4 text-teal-400" />
            Gemini &amp; Owner Profile
          </h2>
          <dl className="divide-y divide-slate-800 text-xs">
            <ConfigRow
              label="Gemini API Key (Server)"
              value={system?.geminiConfigured ? 'Configured (Hidden)' : 'Missing GEMINI_API_KEY'}
              badge={system?.geminiConfigured ? 'emerald' : 'rose'}
            />
            <ConfigRow
              label="Configured GEMINI_MODEL"
              value={system?.geminiModel || 'gemini-3.5-flash-lite'}
            />
            <ConfigRow label="Authenticated Owner ID" value={user?.uid || '—'} />
            <ConfigRow label="Owner Email" value={user?.email || '—'} />
            <ConfigRow label="Auth Provider" value={user?.authProvider || '—'} />
          </dl>
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-[#0c1322] p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            Demonstration Hierarchy Seed
          </div>
          <p className="text-xs text-slate-400">
            Ensures the canonical demonstration contexts (<code className="font-mono text-emerald-300">core</code>,{' '}
            <code className="font-mono text-emerald-300">core/personal</code>,{' '}
            <code className="font-mono text-emerald-300">core/trivora/client-a</code>,{' '}
            <code className="font-mono text-emerald-300">core/trivora/client-b</code>,{' '}
            <code className="font-mono text-emerald-300">core/raimo</code>,{' '}
            <code className="font-mono text-emerald-300">core/freetools</code>,{' '}
            <code className="font-mono text-emerald-300">core/research</code>) exist for the current owner.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isDemoSession && (
            <button
              onClick={() => handleSeed({ reset: true })}
              disabled={seeding}
              className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-950/50 px-3.5 py-2 text-xs font-medium text-amber-200 hover:bg-amber-900/50 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {seeding ? 'Resetting...' : 'Reset Demo Workspace'}
            </button>
          )}
          <button
            onClick={() => handleSeed({ force: true })}
            disabled={seeding}
            className="inline-flex items-center gap-1.5 rounded-md bg-gradient-to-r from-teal-600 to-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:from-teal-500 hover:to-emerald-500 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {seeding ? 'Seeding...' : 'Ensure Demo Seed Exists'}
          </button>
        </div>
      </div>
    </div>
  );
}

function ConfigRow({ label, value, badge = null }) {
  const styles = {
    emerald: 'bg-emerald-950/70 text-emerald-300 border-emerald-500/30',
    amber: 'bg-amber-950/70 text-amber-300 border-amber-500/30',
    rose: 'bg-rose-950/70 text-rose-300 border-rose-500/30',
    slate: 'bg-slate-800 text-slate-300 border-slate-700',
  };

  return (
    <div className="py-2.5 flex items-center justify-between gap-4">
      <dt className="text-slate-400">{label}</dt>
      <dd>
        {badge ? (
          <span
            className={`rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${
              styles[badge]
            }`}
          >
            {value}
          </span>
        ) : (
          <span className="font-mono text-[11px] font-medium text-slate-200">
            {value}
          </span>
        )}
      </dd>
    </div>
  );
}
