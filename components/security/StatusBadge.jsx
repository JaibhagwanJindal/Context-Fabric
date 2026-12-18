'use client';

import React from 'react';
import { Lock, ShieldAlert, ShieldCheck, Globe, KeyRound } from 'lucide-react';

export function PrivacyBadge({ privacy }) {
  if (privacy === 'private') {
    return (
      <span className="inline-flex items-center gap-1 rounded border border-slate-300 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
        <Lock className="h-3 w-3 text-slate-500" />
        Private
      </span>
    );
  }
  if (privacy === 'restricted') {
    return (
      <span className="inline-flex items-center gap-1 rounded border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">
        <KeyRound className="h-3 w-3 text-indigo-600" />
        Restricted
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded border border-teal-200 bg-teal-50 px-2 py-0.5 text-xs font-medium text-teal-700">
      <Globe className="h-3 w-3 text-teal-600" />
      Shared
    </span>
  );
}

export function EventStatusBadge({ allowed, eventType }) {
  if (!allowed) {
    return (
      <span className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700">
        <ShieldAlert className="h-3 w-3" />
        {eventType}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded border border-teal-200 bg-teal-50 px-2 py-0.5 text-xs font-medium text-teal-800">
      <ShieldCheck className="h-3 w-3 text-teal-600" />
      {eventType}
    </span>
  );
}
