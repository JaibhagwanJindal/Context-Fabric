'use client';

import React from 'react';
import { Lock, ShieldAlert, ShieldCheck, Globe, KeyRound } from 'lucide-react';

export function PrivacyBadge({ privacy }) {
  if (privacy === 'private') {
    return (
      <span className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-800/80 px-2 py-0.5 text-[11px] font-medium text-slate-200">
        <Lock className="h-3 w-3 text-slate-400" />
        Private
      </span>
    );
  }
  if (privacy === 'restricted') {
    return (
      <span className="inline-flex items-center gap-1 rounded border border-teal-700/60 bg-teal-950/60 px-2 py-0.5 text-[11px] font-medium text-teal-200">
        <KeyRound className="h-3 w-3 text-teal-400" />
        Restricted
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded border border-emerald-700/60 bg-emerald-950/60 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
      <Globe className="h-3 w-3 text-emerald-400" />
      Shared
    </span>
  );
}

export function EventStatusBadge({ allowed, eventType }) {
  if (!allowed) {
    return (
      <span className="inline-flex items-center gap-1 rounded border border-rose-500/40 bg-rose-950/60 px-2 py-0.5 text-[11px] font-semibold text-rose-300">
        <ShieldAlert className="h-3 w-3 text-rose-400" />
        {eventType}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-emerald-950/50 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
      <ShieldCheck className="h-3 w-3 text-emerald-400" />
      {eventType}
    </span>
  );
}
