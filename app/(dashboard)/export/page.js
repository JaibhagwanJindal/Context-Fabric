'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, FileJson, FileText, ShieldCheck, AlertCircle } from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';

export default function ExportContextPage() {
  const { apiFetch, getAuthHeaders } = useAuth();
  const [contexts, setContexts] = useState([]);
  const [scopeType, setScopeType] = useState('workspace'); // workspace | contexts | entries
  const [selectedContextIds, setSelectedContextIds] = useState(new Set());
  const [selectedEntryIds, setSelectedEntryIds] = useState(new Set());
  const [includeDescendants, setIncludeDescendants] = useState(true);
  const [includeConversations, setIncludeConversations] = useState(true);
  const [format, setFormat] = useState('json'); // json | markdown
  const [previewData, setPreviewData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');

  const loadContexts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/contexts');
      const list = res.contexts || [];
      setContexts(list);
      if (list.length > 0 && selectedContextIds.size === 0) {
        const clientA = list.find((c) => c.path === 'core/trivora/client-a') || list[0];
        setSelectedContextIds(new Set([clientA.id]));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [apiFetch]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadContexts();
  }, [loadContexts]);

  const allEntries = useMemo(() => {
    const out = [];
    for (const ctx of contexts) {
      for (const e of ctx.entries || []) {
        out.push({ ...e, contextPath: ctx.path });
      }
    }
    return out;
  }, [contexts]);

  const toggleSet = (setter, id) => {
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const buildPayload = () => ({
    scopeType,
    contextIds: Array.from(selectedContextIds),
    entryIds: Array.from(selectedEntryIds),
    includeDescendants,
    includeConversations,
    format,
  });

  const handlePreviewExport = async () => {
    setError('');
    setExporting(true);
    try {
      const res = await apiFetch('/api/export', {
        method: 'POST',
        body: JSON.stringify(buildPayload()),
      });
      setPreviewData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadExport = async () => {
    setError('');
    setExporting(true);
    try {
      const headers = {
        'Content-Type': 'application/json',
        ...(getAuthHeaders ? await getAuthHeaders() : {}),
      };
      const res = await fetch('/api/export', {
        method: 'POST',
        headers,
        body: JSON.stringify({ ...buildPayload(), download: true }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || `Export failed (${res.status})`);
      }

      const blob = await res.blob();
      const disposition = res.headers.get('content-disposition') || '';
      const match = disposition.match(/filename="([^"]+)"/);
      const fileName =
        match?.[1] || `context-fabric-export.${format === 'markdown' ? 'md' : 'json'}`;

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-100">
          Export Context
        </h1>
        <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
          Take your context anywhere. Download portable JSON or Markdown packages preserving hierarchy, IDs, provenance, and timestamps—strictly scoped to contexts you own.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-xs text-rose-200 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#0c1322] p-5 shadow-sm space-y-4 h-fit">
          <div>
            <label className="block text-xs font-semibold text-slate-200 mb-2">
              1. Export Scope
            </label>
            <div className="grid grid-cols-3 gap-2 text-xs">
              {[
                { id: 'workspace', label: 'Full Workspace' },
                { id: 'contexts', label: 'Selected Folders' },
                { id: 'entries', label: 'Selected Entries' },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setScopeType(s.id)}
                  className={`rounded-md border px-2.5 py-2 font-medium transition-colors ${
                    scopeType === s.id
                      ? 'border-emerald-500/50 bg-emerald-950/60 text-emerald-200'
                      : 'border-slate-800 bg-[#080d18] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {scopeType === 'contexts' && (
            <div className="space-y-2">
              <div className="text-xs font-medium text-slate-300">
                Select Folders ({selectedContextIds.size})
              </div>
              <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1">
                {contexts.map((c) => (
                  <label
                    key={c.id}
                    className="flex items-center justify-between gap-2 rounded-md border border-slate-800 bg-[#080d18] px-3 py-2 text-xs cursor-pointer"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={selectedContextIds.has(c.id)}
                        onChange={() => toggleSet(setSelectedContextIds, c.id)}
                      />
                      <span className="font-mono text-emerald-300 truncate">{c.path}</span>
                    </span>
                    <span className="text-[10px] text-slate-500">{c.entryCount} entries</span>
                  </label>
                ))}
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-300 pt-1">
                <input
                  type="checkbox"
                  checked={includeDescendants}
                  onChange={(e) => setIncludeDescendants(e.target.checked)}
                />
                Include nested child contexts
              </label>
            </div>
          )}

          {scopeType === 'entries' && (
            <div className="space-y-2">
              <div className="text-xs font-medium text-slate-300">
                Select Entries ({selectedEntryIds.size})
              </div>
              <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                {allEntries.map((e) => (
                  <label
                    key={e.id}
                    className="flex items-start gap-2 rounded-md border border-slate-800 bg-[#080d18] px-3 py-2 text-xs cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={selectedEntryIds.has(e.id)}
                      onChange={() => toggleSet(setSelectedEntryIds, e.id)}
                      className="mt-0.5"
                    />
                    <div className="min-w-0">
                      <div className="font-medium text-slate-100 truncate">{e.title}</div>
                      <div className="font-mono text-[10px] text-slate-400">{e.contextPath}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-200 mb-2">
              2. Output Format
            </label>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => setFormat('json')}
                className={`flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 font-medium ${
                  format === 'json'
                    ? 'border-emerald-500/50 bg-emerald-950/60 text-emerald-200'
                    : 'border-slate-800 bg-[#080d18] text-slate-400'
                }`}
              >
                <FileJson className="h-4 w-4" />
                Portable JSON
              </button>
              <button
                type="button"
                onClick={() => setFormat('markdown')}
                className={`flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 font-medium ${
                  format === 'markdown'
                    ? 'border-emerald-500/50 bg-emerald-950/60 text-emerald-200'
                    : 'border-slate-800 bg-[#080d18] text-slate-400'
                }`}
              >
                <FileText className="h-4 w-4" />
                Markdown (.md)
              </button>
            </div>
          </div>

          {format === 'json' && scopeType !== 'entries' && (
            <label className="flex items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={includeConversations}
                onChange={(e) => setIncludeConversations(e.target.checked)}
              />
              Include archived imported conversation transcripts
            </label>
          )}

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              disabled={loading || exporting}
              onClick={handlePreviewExport}
              className="flex-1 rounded-md border border-slate-700 bg-[#080d18] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-50"
            >
              Preview Output
            </button>
            <button
              type="button"
              disabled={loading || exporting}
              onClick={handleDownloadExport}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-md bg-gradient-to-r from-teal-600 to-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:from-teal-500 hover:to-emerald-500 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              {exporting ? 'Exporting...' : 'Download File'}
            </button>
          </div>

          <div className="rounded-md border border-slate-800 bg-[#080d18] p-2.5 text-[11px] text-slate-400 flex items-start gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              Export validates owner authorization server-side for every requested context and entry and logs a <code className="font-mono text-emerald-300">CONTEXT_EXPORTED</code> audit event.
            </span>
          </div>
        </div>

        {/* Export Preview Pane */}
        <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0c1322] shadow-sm flex flex-col min-h-[460px]">
          <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3 text-xs">
            <span className="font-semibold text-slate-200">
              {previewData ? previewData.fileName : 'Portable Package Preview'}
            </span>
            {previewData?.summary && (
              <span className="font-mono text-[11px] text-emerald-300">
                {previewData.summary.contextCount} contexts · {previewData.summary.entryCount} entries
              </span>
            )}
          </div>
          <div className="flex-1 p-4 overflow-auto">
            {previewData ? (
              <pre className="font-mono text-[11px] text-slate-300 whitespace-pre-wrap leading-relaxed">
                {previewData.content}
              </pre>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-500 text-center py-16">
                Click <strong>Preview Output</strong> to inspect the generated JSON or Markdown package, or click <strong>Download File</strong> directly.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
