'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  XCircle,
  Clock,
  ShieldCheck,
  Send,
} from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';

export default function ContextPromotionPage() {
  const { apiFetch } = useAuth();
  const [contexts, setContexts] = useState([]);
  const [requests, setRequests] = useState([]);
  const [sourceContextId, setSourceContextId] = useState('');
  const [destinationContextId, setDestinationContextId] = useState('');
  const [entryId, setEntryId] = useState('');
  const [proposedTitle, setProposedTitle] = useState('');
  const [proposedContent, setProposedContent] = useState('');
  const [rationale, setRationale] = useState('');
  const [reviewNotes, setReviewNotes] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const sourceContextIdRef = useRef(sourceContextId);
  sourceContextIdRef.current = sourceContextId;

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ctxRes, promoRes] = await Promise.all([
        apiFetch('/api/contexts'),
        apiFetch('/api/promotions'),
      ]);
      const ctxList = ctxRes.contexts || [];
      setContexts(ctxList);
      setRequests(promoRes.requests || []);

      if (!sourceContextIdRef.current && ctxList.length > 0) {
        const clientA = ctxList.find((c) => c.path === 'core/trivora/client-a');
        const firstChild = clientA || ctxList.find((c) => c.parentId);
        if (firstChild) {
          setSourceContextId(firstChild.id);
        }
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const byId = useMemo(
    () => new Map(contexts.map((c) => [c.id, c])),
    [contexts]
  );

  const sourceContext = byId.get(sourceContextId) || null;

  const authorizedAncestors = useMemo(() => {
    const list = [];
    let cursor = sourceContext;
    const seen = new Set();
    while (cursor?.parentId && !seen.has(cursor.parentId)) {
      seen.add(cursor.parentId);
      const parent = byId.get(cursor.parentId);
      if (!parent) break;
      list.push(parent);
      cursor = parent;
    }
    return list;
  }, [sourceContext, byId]);

  useEffect(() => {
    if (authorizedAncestors.length > 0) {
      if (!authorizedAncestors.some((a) => a.id === destinationContextId)) {
        setDestinationContextId(authorizedAncestors[0].id);
      }
    } else {
      setDestinationContextId('');
    }
  }, [authorizedAncestors, destinationContextId]);

  const sourceEntries = useMemo(
    () => sourceContext?.entries || [],
    [sourceContext]
  );

  useEffect(() => {
    if (sourceEntries.length > 0) {
      const chosen =
        sourceEntries.find((e) => e.id === entryId) || sourceEntries[0];
      if (chosen && chosen.id !== entryId) {
        setEntryId(chosen.id);
        setProposedTitle(chosen.title);
        setProposedContent(chosen.content);
      }
    } else {
      setEntryId('');
      setProposedTitle('');
      setProposedContent('');
    }
  }, [sourceEntries, entryId]);

  const handleSelectEntry = (id) => {
    setEntryId(id);
    const chosen = sourceEntries.find((e) => e.id === id);
    if (chosen) {
      setProposedTitle(chosen.title);
      setProposedContent(chosen.content);
    }
  };

  const handleCreateProposal = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await apiFetch('/api/promotions', {
        method: 'POST',
        body: JSON.stringify({
          sourceContextId,
          destinationContextId,
          entryId,
          proposedTitle,
          proposedContent,
          rationale,
        }),
      });
      setRationale('');
      setNotice('Promotion proposal created and queued for owner review.');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleReview = async (requestId, decision) => {
    setError('');
    setNotice('');
    try {
      await apiFetch(`/api/promotions/${requestId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          decision,
          reviewNote: reviewNotes[requestId] || '',
        }),
      });
      setNotice(
        decision === 'approved'
          ? 'Promotion approved! Entry written to destination context with provenance; original source context preserved.'
          : 'Promotion proposal rejected.'
      );
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-100">
          Context Promotion
        </h1>
        <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
          Selective, owner-approved knowledge promotion from child contexts into authorized parent contexts with full provenance and zero source mutation.
        </p>
      </div>

      {error && (
        <div className="rounded-md border border-rose-500/40 bg-rose-950/50 px-4 py-2.5 text-xs text-rose-200">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-md border border-emerald-500/40 bg-emerald-950/50 px-4 py-2.5 text-xs text-emerald-200">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleCreateProposal}
          className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#0c1322] p-5 shadow-sm space-y-4 h-fit"
        >
          <div className="text-sm font-semibold text-slate-100 flex items-center gap-1.5">
            <ArrowUpRight className="h-4 w-4 text-emerald-400" />
            Create Promotion Proposal
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              1. Source Child Context
            </label>
            <select
              value={sourceContextId}
              onChange={(e) => {
                setSourceContextId(e.target.value);
                setEntryId('');
              }}
              className="w-full rounded-md border border-slate-700 bg-[#080d18] px-2.5 py-2 text-xs font-mono text-slate-100"
            >
              {contexts
                .filter((c) => c.parentId)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.path}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              2. Authorized Parent Destination
            </label>
            <select
              value={destinationContextId}
              onChange={(e) => setDestinationContextId(e.target.value)}
              className="w-full rounded-md border border-slate-700 bg-[#080d18] px-2.5 py-2 text-xs font-mono text-slate-100"
            >
              {authorizedAncestors.length === 0 ? (
                <option value="">No authorized parent context</option>
              ) : (
                authorizedAncestors.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.path} ({a.name})
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              3. Select Knowledge Entry
            </label>
            <select
              value={entryId}
              onChange={(e) => handleSelectEntry(e.target.value)}
              className="w-full rounded-md border border-slate-700 bg-[#080d18] px-2.5 py-2 text-xs text-slate-100"
            >
              {sourceEntries.length === 0 ? (
                <option value="">No entries in selected source</option>
              ) : (
                sourceEntries.map((ent) => (
                  <option key={ent.id} value={ent.id}>
                    {ent.title}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Proposed Title at Destination
            </label>
            <input
              type="text"
              required
              value={proposedTitle}
              onChange={(e) => setProposedTitle(e.target.value)}
              className="w-full rounded-md border border-slate-700 bg-[#080d18] px-2.5 py-1.5 text-xs text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Proposed Generalized Content
            </label>
            <textarea
              rows={3}
              required
              value={proposedContent}
              onChange={(e) => setProposedContent(e.target.value)}
              className="w-full rounded-md border border-slate-700 bg-[#080d18] px-2.5 py-1.5 text-xs text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Promotion Rationale
            </label>
            <input
              type="text"
              value={rationale}
              onChange={(e) => setRationale(e.target.value)}
              placeholder="Why should this insight be promoted upward?"
              className="w-full rounded-md border border-slate-700 bg-[#080d18] px-2.5 py-1.5 text-xs text-slate-100"
            />
          </div>

          <button
            type="submit"
            disabled={!sourceContextId || !destinationContextId || !entryId}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-md bg-gradient-to-r from-teal-600 to-emerald-600 px-4 py-2 text-xs font-medium text-white hover:from-teal-500 hover:to-emerald-500 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            Propose Context Promotion
          </button>
        </form>

        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-xl border border-slate-800 bg-[#0c1322] shadow-sm">
            <div className="border-b border-slate-800 px-4 py-3 flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                Promotion Review Queue ({requests.length})
              </span>
            </div>

            {loading ? (
              <div className="p-6 text-xs text-slate-400">Loading promotions...</div>
            ) : requests.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                No promotion proposals yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-800/80">
                {requests.map((req) => (
                  <div key={req.id} className="p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <StatusPill status={req.status} />
                        <span className="font-mono text-[11px] text-emerald-300 bg-[#080d18] border border-slate-800 px-2 py-0.5 rounded">
                          {req.sourceContextPath} → {req.destinationContextPath}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono text-slate-500">
                        {new Date(req.createdAt).toLocaleString()}
                      </span>
                    </div>

                    <div>
                      <div className="text-xs font-semibold text-slate-100">
                        {req.proposedTitle}
                      </div>
                      <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                        {req.proposedContent}
                      </p>
                      {req.rationale && (
                        <p className="mt-1 text-[11px] text-slate-400 italic">
                          Rationale: {req.rationale}
                        </p>
                      )}
                    </div>

                    {req.status === 'pending' ? (
                      <div className="pt-2 border-t border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                        <input
                          type="text"
                          value={reviewNotes[req.id] || ''}
                          onChange={(e) =>
                            setReviewNotes({
                              ...reviewNotes,
                              [req.id]: e.target.value,
                            })
                          }
                          placeholder="Optional owner review note..."
                          className="flex-1 rounded-md border border-slate-700 bg-[#080d18] px-2.5 py-1.5 text-xs text-slate-100"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleReview(req.id, 'approved')}
                            className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReview(req.id, 'rejected')}
                            className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-950/60 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-900/70"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Reject
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-md bg-[#080d18] border border-slate-800 px-3 py-2 text-[11px] text-slate-400 space-y-0.5">
                        <div>
                          Reviewed by <code className="font-mono text-slate-200">{req.reviewedBy}</code>{' '}
                          on {new Date(req.reviewedAt).toLocaleString()}
                        </div>
                        {req.promotedEntryId && (
                          <div>
                            Destination Entry ID:{' '}
                            <code className="font-mono text-emerald-300">
                              {req.promotedEntryId}
                            </code>{' '}
                            (Source entry <code className="font-mono text-slate-300">{req.entryId}</code> preserved)
                          </div>
                        )}
                        {req.reviewNote && <div>Note: {req.reviewNote}</div>}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatusPill({ status }) {
  if (status === 'approved') {
    return (
      <span className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-950/60 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
        <CheckCircle2 className="h-3 w-3" />
        Approved
      </span>
    );
  }
  if (status === 'rejected') {
    return (
      <span className="inline-flex items-center gap-1 rounded border border-rose-500/40 bg-rose-950/60 px-2 py-0.5 text-[11px] font-semibold text-rose-300">
        <XCircle className="h-3 w-3" />
        Rejected
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-950/60 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
      <Clock className="h-3 w-3" />
      Pending Review
    </span>
  );
}
