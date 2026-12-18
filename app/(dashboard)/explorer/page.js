'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  FolderTree,
  Plus,
  ChevronRight,
  ChevronDown,
  Lock,
  GitBranch,
  FileText,
  Edit3,
  Trash2,
  Check,
  Sparkles,
  Search,
  ArrowUpRight,
  MessageSquare,
} from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { PrivacyBadge } from '@/components/security/StatusBadge';

export default function MyContextPage() {
  const { apiFetch } = useAuth();
  const [contexts, setContexts] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [expanded, setExpanded] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Search & Filter controls
  const [searchQuery, setSearchQuery] = useState('');
  const [privacyFilter, setPrivacyFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');

  // Create context form state
  const [showCreateCtx, setShowCreateCtx] = useState(false);
  const [newCtx, setNewCtx] = useState({
    parentId: '',
    name: '',
    slug: '',
    kind: 'workspace',
    privacy: 'private',
    inheritParent: false,
    description: '',
  });

  // Entry form state
  const [showAddEntry, setShowAddEntry] = useState(false);
  const [newEntry, setNewEntry] = useState({
    title: '',
    content: '',
    tags: '',
    sensitivity: 'standard',
  });
  const [editingEntryId, setEditingEntryId] = useState(null);
  const [editEntryDraft, setEditEntryDraft] = useState({ title: '', content: '' });

  const loadHierarchy = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch('/api/contexts');
      const list = data.contexts || [];
      setContexts(list);
      if (list.length > 0) {
        setExpanded((prev) => {
          if (prev.size > 0) return prev;
          return new Set(list.map((c) => c.id));
        });
        setSelectedId((prev) => {
          if (prev && list.some((c) => c.id === prev)) return prev;
          const clientA = list.find((c) => c.path === 'core/trivora/client-a');
          return clientA ? clientA.id : list[0].id;
        });
      }
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        if (params.get('new') === '1') {
          setShowCreateCtx(true);
        }
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    loadHierarchy();
  }, [loadHierarchy]);

  const selectedContext = useMemo(
    () => contexts.find((c) => c.id === selectedId) || null,
    [contexts, selectedId]
  );

  const visibleContexts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return contexts.filter((c) => {
      if (privacyFilter !== 'all' && c.privacy !== privacyFilter) return false;
      if (!q) return true;
      const matchesCtx =
        c.name.toLowerCase().includes(q) ||
        c.path.toLowerCase().includes(q) ||
        (c.description || '').toLowerCase().includes(q);
      const matchesEntry = (c.entries || []).some(
        (e) =>
          e.title.toLowerCase().includes(q) ||
          e.content.toLowerCase().includes(q) ||
          (e.tags || []).some((t) => t.toLowerCase().includes(q))
      );
      return matchesCtx || matchesEntry;
    });
  }, [contexts, searchQuery, privacyFilter]);

  const visibleIds = useMemo(
    () => new Set(visibleContexts.map((c) => c.id)),
    [visibleContexts]
  );

  const treeByParent = useMemo(() => {
    const map = new Map();
    for (const c of contexts) {
      // Show context if it matches filters OR has a descendant matching filters
      const key = c.parentId && visibleIds.has(c.parentId) ? c.parentId : '__root__';
      if (!visibleIds.has(c.id)) continue;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(c);
    }
    return map;
  }, [contexts, visibleIds]);

  const filteredEntries = useMemo(() => {
    if (!selectedContext) return [];
    const q = searchQuery.trim().toLowerCase();
    return (selectedContext.entries || []).filter((e) => {
      const src = e.provenance?.sourceType || 'manual';
      if (sourceFilter !== 'all' && src !== sourceFilter) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        e.content.toLowerCase().includes(q) ||
        (e.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [selectedContext, searchQuery, sourceFilter]);

  const handleToggleInheritance = async () => {
    if (!selectedContext || !selectedContext.parentId) return;
    setError('');
    setNotice('');
    try {
      await apiFetch(`/api/contexts/${selectedContext.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ inheritParent: !selectedContext.inheritParent }),
      });
      setNotice(
        `Parent inheritance ${!selectedContext.inheritParent ? 'enabled' : 'disabled'} for ${selectedContext.path}.`
      );
      await loadHierarchy();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleChangePrivacy = async (privacy) => {
    if (!selectedContext) return;
    setError('');
    setNotice('');
    try {
      await apiFetch(`/api/contexts/${selectedContext.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ privacy }),
      });
      setNotice(`Privacy updated to "${privacy}" on ${selectedContext.path}.`);
      await loadHierarchy();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCreateContext = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const res = await apiFetch('/api/contexts', {
        method: 'POST',
        body: JSON.stringify({
          ...newCtx,
          parentId: newCtx.parentId || null,
        }),
      });
      setShowCreateCtx(false);
      setNewCtx({
        parentId: '',
        name: '',
        slug: '',
        kind: 'workspace',
        privacy: 'private',
        inheritParent: false,
        description: '',
      });
      await loadHierarchy();
      setSelectedId(res.context.id);
      setNotice(`Created context ${res.context.path}.`);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteContext = async (ctxObj) => {
    setError('');
    setNotice('');
    try {
      await apiFetch(`/api/contexts/${ctxObj.id}`, { method: 'DELETE' });
      setNotice(`Deleted context ${ctxObj.path}.`);
      setSelectedId(null);
      await loadHierarchy();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCreateEntry = async (e) => {
    e.preventDefault();
    if (!selectedContext) return;
    setError('');
    try {
      await apiFetch(`/api/contexts/${selectedContext.id}/entries`, {
        method: 'POST',
        body: JSON.stringify({
          title: newEntry.title,
          content: newEntry.content,
          tags: newEntry.tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
          sensitivity: newEntry.sensitivity,
        }),
      });
      setShowAddEntry(false);
      setNewEntry({ title: '', content: '', tags: '', sensitivity: 'standard' });
      setNotice(`Added entry to ${selectedContext.path}.`);
      await loadHierarchy();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveEditEntry = async (entryId) => {
    setError('');
    try {
      await apiFetch(`/api/entries/${entryId}`, {
        method: 'PATCH',
        body: JSON.stringify(editEntryDraft),
      });
      setEditingEntryId(null);
      setNotice('Entry updated.');
      await loadHierarchy();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteEntry = async (entryId, title) => {
    setError('');
    setNotice('');
    try {
      await apiFetch(`/api/entries/${entryId}`, { method: 'DELETE' });
      setNotice(`Deleted entry "${title}".`);
      await loadHierarchy();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSeedDemo = async () => {
    setError('');
    try {
      await apiFetch('/api/seed', { method: 'POST', body: JSON.stringify({}) });
      await loadHierarchy();
      setNotice('Seeded demonstration hierarchy.');
    } catch (err) {
      setError(err.message);
    }
  };

  const renderTreeNodes = (parentId = '__root__', depth = 0) => {
    const children = treeByParent.get(parentId) || [];
    return children.map((node) => {
      const subChildren = treeByParent.get(node.id) || [];
      const hasChildren = subChildren.length > 0;
      const isExpanded = expanded.has(node.id);
      const isSelected = selectedId === node.id;

      return (
        <div key={node.id}>
          <div
            onClick={() => setSelectedId(node.id)}
            style={{ paddingLeft: `${depth * 14 + 10}px` }}
            className={`group flex items-center justify-between gap-2 rounded-md py-1.5 pr-2.5 text-xs cursor-pointer transition-colors ${
              isSelected
                ? 'bg-emerald-950/60 text-emerald-200 font-semibold border border-emerald-500/30'
                : 'text-slate-300 hover:bg-slate-800/60 border border-transparent'
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              {hasChildren ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setExpanded((prev) => {
                      const next = new Set(prev);
                      if (next.has(node.id)) next.delete(node.id);
                      else next.add(node.id);
                      return next;
                    });
                  }}
                  className="p-0.5 text-slate-400 hover:text-slate-200"
                >
                  {isExpanded ? (
                    <ChevronDown className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" />
                  )}
                </button>
              ) : (
                <span className="w-4" />
              )}
              <span className="truncate">{node.name}</span>
              {node.isDemoSeed && (
                <span className="rounded bg-amber-950/70 border border-amber-500/30 px-1 text-[9px] font-mono text-amber-300">
                  SEED
                </span>
              )}
            </div>
            <span className="font-mono text-[10px] text-slate-500 shrink-0">
              {node.entryCount}
            </span>
          </div>
          {hasChildren && isExpanded && (
            <div className="mt-0.5 space-y-0.5">{renderTreeNodes(node.id, depth + 1)}</div>
          )}
        </div>
      );
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-100">
            My Context
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Organise hierarchical folders, search entries, manage privacy and parent inheritance, and inspect provenance.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {contexts.length === 0 && !loading && (
            <button
              onClick={handleSeedDemo}
              className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-950/50 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-900/50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Seed Demo Data
            </button>
          )}
          <Link
            href="/promotions"
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#0d1424] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            <ArrowUpRight className="h-3.5 w-3.5 text-teal-400" />
            Promotion Queue
          </Link>
          <button
            onClick={() => {
              setNewCtx((prev) => ({
                ...prev,
                parentId: selectedContext?.id || '',
              }));
              setShowCreateCtx((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 rounded-md bg-gradient-to-r from-teal-600 to-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:from-teal-500 hover:to-emerald-500"
          >
            <Plus className="h-3.5 w-3.5" />
            New Context
          </button>
        </div>
      </div>

      {/* Search & Filters Bar */}
      <div className="rounded-xl border border-slate-800 bg-[#0c1322] p-3 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-3.5 w-3.5 text-slate-500 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search contexts, paths, entry titles, content, or #tags..."
            className="w-full rounded-md border border-slate-700 bg-[#080d18] pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-2">
          <select
            value={privacyFilter}
            onChange={(e) => setPrivacyFilter(e.target.value)}
            className="rounded-md border border-slate-700 bg-[#080d18] px-2.5 py-1.5 text-xs text-slate-200"
          >
            <option value="all">Privacy: All</option>
            <option value="private">Private</option>
            <option value="restricted">Restricted</option>
            <option value="shared">Shared</option>
          </select>
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="rounded-md border border-slate-700 bg-[#080d18] px-2.5 py-1.5 text-xs text-slate-200"
          >
            <option value="all">Source: All</option>
            <option value="manual">Manual</option>
            <option value="import">Imported</option>
            <option value="promotion">Promoted</option>
            <option value="seed">Seed</option>
          </select>
        </div>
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

      {showCreateCtx && (
        <form
          onSubmit={handleCreateContext}
          className="rounded-xl border border-emerald-500/30 bg-[#0c1322] p-4 shadow-sm space-y-3"
        >
          <div className="text-sm font-semibold text-slate-100">
            Create Identity or Nested Child Context
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Parent Context
              </label>
              <select
                value={newCtx.parentId}
                onChange={(e) => setNewCtx({ ...newCtx, parentId: e.target.value })}
                className="w-full rounded-md border border-slate-700 bg-[#080d18] px-2.5 py-1.5 text-xs text-slate-100"
              >
                <option value="">(Root Level — New Central Core)</option>
                {contexts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.path}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Name
              </label>
              <input
                type="text"
                required
                value={newCtx.name}
                onChange={(e) => setNewCtx({ ...newCtx, name: e.target.value })}
                placeholder="e.g. Client C or Project Nova"
                className="w-full rounded-md border border-slate-700 bg-[#080d18] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Kind &amp; Privacy
              </label>
              <div className="flex gap-2">
                <select
                  value={newCtx.kind}
                  onChange={(e) => setNewCtx({ ...newCtx, kind: e.target.value })}
                  className="w-1/2 rounded-md border border-slate-700 bg-[#080d18] px-2 py-1.5 text-xs text-slate-100"
                >
                  <option value="identity">Identity</option>
                  <option value="company">Company</option>
                  <option value="client">Client</option>
                  <option value="project">Project</option>
                  <option value="workspace">Workspace</option>
                </select>
                <select
                  value={newCtx.privacy}
                  onChange={(e) => setNewCtx({ ...newCtx, privacy: e.target.value })}
                  className="w-1/2 rounded-md border border-slate-700 bg-[#080d18] px-2 py-1.5 text-xs text-slate-100"
                >
                  <option value="private">Private</option>
                  <option value="restricted">Restricted</option>
                  <option value="shared">Shared</option>
                </select>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
            <input
              type="text"
              value={newCtx.description}
              onChange={(e) => setNewCtx({ ...newCtx, description: e.target.value })}
              placeholder="Context boundary description..."
              className="w-full rounded-md border border-slate-700 bg-[#080d18] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
            />
            <label className="flex items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={newCtx.inheritParent}
                onChange={(e) =>
                  setNewCtx({ ...newCtx, inheritParent: e.target.checked })
                }
              />
              Explicitly inherit non-private parent context
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateCtx(false)}
              className="rounded-md border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
            >
              Create Context
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Directory Tree */}
        <div className="lg:col-span-4 rounded-xl border border-slate-800 bg-[#0c1322] p-3 shadow-sm h-fit">
          <div className="flex items-center justify-between px-2 pb-2.5 mb-2 border-b border-slate-800">
            <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
              <FolderTree className="h-3.5 w-3.5 text-emerald-400" />
              Context Directory
            </span>
            <span className="text-[11px] font-mono text-slate-400">
              {visibleContexts.length}/{contexts.length}
            </span>
          </div>
          {loading ? (
            <div className="p-4 text-xs text-slate-400">Loading directory...</div>
          ) : visibleContexts.length === 0 ? (
            <div className="p-4 text-xs text-slate-400">
              No contexts match your current search/filter.
            </div>
          ) : (
            <div className="space-y-0.5">{renderTreeNodes('__root__', 0)}</div>
          )}
        </div>

        {/* Selected Context Inspector */}
        <div className="lg:col-span-8 space-y-4">
          {!selectedContext ? (
            <div className="rounded-xl border border-slate-800 bg-[#0c1322] p-8 text-center text-sm text-slate-400">
              Select a context from the directory to inspect its policy, entries, and provenance.
            </div>
          ) : (
            <>
              <div className="rounded-xl border border-slate-800 bg-[#0c1322] p-5 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base font-semibold text-slate-100">
                        {selectedContext.name}
                      </h2>
                      <PrivacyBadge privacy={selectedContext.privacy} />
                      <span className="rounded border border-slate-700 bg-[#080d18] px-2 py-0.5 text-[11px] font-medium text-slate-300 capitalize">
                        {selectedContext.kind}
                      </span>
                      {selectedContext.isDemoSeed && (
                        <span className="rounded border border-amber-500/30 bg-amber-950/60 px-2 py-0.5 text-[10px] font-mono text-amber-300">
                          DEMO SEED DATA
                        </span>
                      )}
                    </div>
                    <div className="mt-1 font-mono text-xs text-emerald-300">
                      {selectedContext.path}
                    </div>
                    {selectedContext.description && (
                      <p className="mt-2 text-xs text-slate-300">
                        {selectedContext.description}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono text-slate-500">
                      ID: {selectedContext.id}
                    </span>
                    {selectedContext.parentId && (
                      <button
                        type="button"
                        onClick={() => handleDeleteContext(selectedContext)}
                        title="Delete leaf context"
                        className="rounded border border-rose-500/30 bg-rose-950/40 p-1.5 text-rose-300 hover:bg-rose-900/50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Policy Controls */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-800">
                  <div className="rounded-md border border-slate-800 bg-[#080d18] p-3 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                        <GitBranch className="h-3.5 w-3.5 text-teal-400" />
                        Parent Inheritance
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {selectedContext.parentId
                          ? selectedContext.inheritParent
                            ? 'Enabled: inherits non-private parent entries'
                            : 'Disabled: strictly isolated from parent'
                          : 'Root context has no parent'}
                      </div>
                    </div>
                    {selectedContext.parentId && (
                      <button
                        onClick={handleToggleInheritance}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium border ${
                          selectedContext.inheritParent
                            ? 'border-emerald-500/40 bg-emerald-600 text-white hover:bg-emerald-500'
                            : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                        }`}
                      >
                        {selectedContext.inheritParent ? 'Enabled' : 'Disabled'}
                      </button>
                    )}
                  </div>

                  <div className="rounded-md border border-slate-800 bg-[#080d18] p-3 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                        <Lock className="h-3.5 w-3.5 text-emerald-400" />
                        Privacy Policy
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        Private prevents passive child inheritance
                      </div>
                    </div>
                    <select
                      value={selectedContext.privacy}
                      onChange={(e) => handleChangePrivacy(e.target.value)}
                      className="rounded-md border border-slate-700 bg-[#0c1322] px-2 py-1 text-xs font-medium text-slate-200"
                    >
                      <option value="private">Private</option>
                      <option value="restricted">Restricted</option>
                      <option value="shared">Shared</option>
                    </select>
                  </div>
                </div>

                {/* Provenance Bar */}
                <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-x-4 gap-y-1 pt-1">
                  <span>
                    Provenance:{' '}
                    <strong className="text-slate-200">
                      {selectedContext.provenance?.sourceType || 'manual'}
                    </strong>
                  </span>
                  <span>
                    Owner:{' '}
                    <code className="font-mono text-emerald-300">
                      {selectedContext.ownerId}
                    </code>
                  </span>
                  <span>
                    Updated: {new Date(selectedContext.updatedAt).toLocaleString()}
                  </span>
                </div>
              </div>

              {/* Context Entries */}
              <div className="rounded-xl border border-slate-800 bg-[#0c1322] shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
                  <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                    <FileText className="h-4 w-4 text-emerald-400" />
                    Context Entries ({filteredEntries.length})
                  </h3>
                  <button
                    onClick={() => setShowAddEntry((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-[#080d18] px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-800"
                  >
                    <Plus className="h-3.5 w-3.5 text-emerald-400" />
                    Add Entry
                  </button>
                </div>

                {showAddEntry && (
                  <form
                    onSubmit={handleCreateEntry}
                    className="border-b border-slate-800 bg-[#080d18] p-4 space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        type="text"
                        required
                        value={newEntry.title}
                        onChange={(e) =>
                          setNewEntry({ ...newEntry, title: e.target.value })
                        }
                        placeholder="Entry title"
                        className="sm:col-span-2 rounded-md border border-slate-700 bg-[#0c1322] px-2.5 py-1.5 text-xs text-slate-100"
                      />
                      <select
                        value={newEntry.sensitivity}
                        onChange={(e) =>
                          setNewEntry({ ...newEntry, sensitivity: e.target.value })
                        }
                        className="rounded-md border border-slate-700 bg-[#0c1322] px-2.5 py-1.5 text-xs text-slate-100"
                      >
                        <option value="standard">Standard</option>
                        <option value="confidential">Confidential</option>
                        <option value="secret">Secret</option>
                      </select>
                    </div>
                    <textarea
                      rows={3}
                      required
                      value={newEntry.content}
                      onChange={(e) =>
                        setNewEntry({ ...newEntry, content: e.target.value })
                      }
                      placeholder="Knowledge content stored in this context..."
                      className="w-full rounded-md border border-slate-700 bg-[#0c1322] px-2.5 py-1.5 text-xs text-slate-100"
                    />
                    <div className="flex items-center justify-between gap-3">
                      <input
                        type="text"
                        value={newEntry.tags}
                        onChange={(e) =>
                          setNewEntry({ ...newEntry, tags: e.target.value })
                        }
                        placeholder="Tags (comma-separated)"
                        className="flex-1 rounded-md border border-slate-700 bg-[#0c1322] px-2.5 py-1.5 text-xs text-slate-100"
                      />
                      <button
                        type="submit"
                        className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
                      >
                        Save Entry
                      </button>
                    </div>
                  </form>
                )}

                <div className="divide-y divide-slate-800/80">
                  {filteredEntries.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-400">
                      No matching entries in this context.
                    </div>
                  ) : (
                    filteredEntries.map((entry) => {
                      const isEditing = editingEntryId === entry.id;
                      return (
                        <div key={entry.id} className="p-4 space-y-2">
                          {isEditing ? (
                            <div className="space-y-2">
                              <input
                                type="text"
                                value={editEntryDraft.title}
                                onChange={(e) =>
                                  setEditEntryDraft({
                                    ...editEntryDraft,
                                    title: e.target.value,
                                  })
                                }
                                className="w-full rounded border border-slate-700 bg-[#080d18] px-2.5 py-1 text-xs font-semibold text-slate-100"
                              />
                              <textarea
                                rows={3}
                                value={editEntryDraft.content}
                                onChange={(e) =>
                                  setEditEntryDraft({
                                    ...editEntryDraft,
                                    content: e.target.value,
                                  })
                                }
                                className="w-full rounded border border-slate-700 bg-[#080d18] px-2.5 py-1.5 text-xs text-slate-100"
                              />
                              <div className="flex justify-end gap-2">
                                <button
                                  onClick={() => setEditingEntryId(null)}
                                  className="rounded border border-slate-700 px-2.5 py-1 text-xs text-slate-300"
                                >
                                  Cancel
                                </button>
                                <button
                                  onClick={() => handleSaveEditEntry(entry.id)}
                                  className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white"
                                >
                                  <Check className="h-3 w-3" />
                                  Save
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <h4 className="text-xs font-semibold text-slate-100">
                                    {entry.title}
                                  </h4>
                                  <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-mono text-slate-300">
                                    {entry.sensitivity}
                                  </span>
                                  {entry.provenance?.sourceType === 'promotion' && (
                                    <span className="rounded border border-teal-500/30 bg-teal-950/60 px-1.5 py-0.5 text-[10px] font-medium text-teal-300">
                                      Promoted from {entry.provenance.sourceContextPath}
                                    </span>
                                  )}
                                  {entry.provenance?.sourceType === 'import' && (
                                    <span className="rounded border border-emerald-500/30 bg-emerald-950/60 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300">
                                      Imported ({entry.provenance.sourcePlatform})
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-1">
                                  <button
                                    onClick={() => {
                                      setEditingEntryId(entry.id);
                                      setEditEntryDraft({
                                        title: entry.title,
                                        content: entry.content,
                                      });
                                    }}
                                    className="text-slate-400 hover:text-slate-100 p-1"
                                    title="Edit entry"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteEntry(entry.id, entry.title)}
                                    className="text-slate-400 hover:text-rose-400 p-1"
                                    title="Delete entry"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                              <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap">
                                {entry.content}
                              </p>
                              <div className="flex items-center gap-2 flex-wrap text-[11px] text-slate-500">
                                {(entry.tags || []).map((tag) => (
                                  <span
                                    key={tag}
                                    className="rounded border border-slate-800 bg-[#080d18] px-1.5 py-0.5 text-[10px] text-slate-300"
                                  >
                                    #{tag}
                                  </span>
                                ))}
                                <span className="font-mono ml-auto">{entry.id}</span>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Preserved Original Imported Conversations (kept separate from extracted knowledge) */}
              {(selectedContext.importedConversations || []).length > 0 && (
                <div className="rounded-xl border border-slate-800 bg-[#0c1322] shadow-sm">
                  <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
                    <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                      <MessageSquare className="h-4 w-4 text-teal-400" />
                      Archived Imported Conversations ({selectedContext.importedConversations.length})
                    </h3>
                    <span className="text-[11px] text-slate-400">
                      Original transcripts preserved separately
                    </span>
                  </div>
                  <div className="divide-y divide-slate-800/80">
                    {selectedContext.importedConversations.map((conv) => (
                      <div key={conv.id} className="p-4 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-100">
                            {conv.title}
                          </span>
                          <span className="font-mono text-[10px] text-teal-300 bg-teal-950/60 border border-teal-500/30 rounded px-1.5 py-0.5">
                            {conv.sourcePlatform} • {conv.messageCount} turns
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400">
                          File: <code className="font-mono text-slate-300">{conv.fileName}</code>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
