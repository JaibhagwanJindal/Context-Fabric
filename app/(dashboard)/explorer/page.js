'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FolderTree,
  Plus,
  ChevronRight,
  ChevronDown,
  Lock,
  GitBranch,
  FileText,
  Edit3,
  Check,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { PrivacyBadge } from '@/components/security/StatusBadge';

export default function ContextExplorerPage() {
  const { apiFetch } = useAuth();
  const [contexts, setContexts] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [expanded, setExpanded] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Create context modal/form state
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

  const treeByParent = useMemo(() => {
    const map = new Map();
    for (const c of contexts) {
      const key = c.parentId || '__root__';
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(c);
    }
    return map;
  }, [contexts]);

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
                ? 'bg-indigo-50 text-indigo-800 font-semibold border border-indigo-200/70'
                : 'text-slate-700 hover:bg-slate-100 border border-transparent'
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
                  className="p-0.5 text-slate-400 hover:text-slate-700"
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
                <span className="rounded bg-amber-100 px-1 py-0.2 text-[9px] font-mono text-amber-800">
                  SEED
                </span>
              )}
            </div>
            <span className="font-mono text-[10px] text-slate-400 shrink-0">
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
          <h1 className="text-xl font-semibold tracking-tight text-navy-900">
            Context Explorer
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Manage hierarchical identities, privacy isolation, parent inheritance policies, and context entries.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {contexts.length === 0 && !loading && (
            <button
              onClick={handleSeedDemo}
              className="inline-flex items-center gap-1.5 rounded-md border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Seed Demo Data
            </button>
          )}
          <button
            onClick={() => {
              setNewCtx((prev) => ({
                ...prev,
                parentId: selectedContext?.id || '',
              }));
              setShowCreateCtx((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" />
            New Context
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-md border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs text-teal-800">
          {notice}
        </div>
      )}

      {showCreateCtx && (
        <form
          onSubmit={handleCreateContext}
          className="rounded-lg border border-indigo-200 bg-white p-4 shadow-sm space-y-3"
        >
          <div className="text-sm font-semibold text-navy-900">
            Create Identity or Nested Child Context
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Parent Context
              </label>
              <select
                value={newCtx.parentId}
                onChange={(e) => setNewCtx({ ...newCtx, parentId: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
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
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Name
              </label>
              <input
                type="text"
                required
                value={newCtx.name}
                onChange={(e) => setNewCtx({ ...newCtx, name: e.target.value })}
                placeholder="e.g. Client C or Project Nova"
                className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kind & Privacy
              </label>
              <div className="flex gap-2">
                <select
                  value={newCtx.kind}
                  onChange={(e) => setNewCtx({ ...newCtx, kind: e.target.value })}
                  className="w-1/2 rounded-md border border-slate-300 px-2 py-1.5 text-xs"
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
                  className="w-1/2 rounded-md border border-slate-300 px-2 py-1.5 text-xs"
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
              className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
            />
            <label className="flex items-center gap-2 text-xs text-slate-700">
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
              className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
            >
              Create Context
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Directory Tree */}
        <div className="lg:col-span-4 rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
          <div className="flex items-center justify-between px-2 pb-2.5 mb-2 border-b border-slate-100">
            <span className="text-xs font-semibold text-navy-900 flex items-center gap-1.5">
              <FolderTree className="h-3.5 w-3.5 text-indigo-600" />
              Context Hierarchy
            </span>
            <span className="text-[11px] text-slate-400">{contexts.length} nodes</span>
          </div>
          {loading ? (
            <div className="p-4 text-xs text-slate-500">Loading directory...</div>
          ) : contexts.length === 0 ? (
            <div className="p-4 text-xs text-slate-500">No contexts created yet.</div>
          ) : (
            <div className="space-y-0.5">{renderTreeNodes('__root__', 0)}</div>
          )}
        </div>

        {/* Selected Context Inspector */}
        <div className="lg:col-span-8 space-y-4">
          {!selectedContext ? (
            <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Select a context from the directory to inspect its policy, entries, and provenance.
            </div>
          ) : (
            <>
              <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base font-semibold text-navy-900">
                        {selectedContext.name}
                      </h2>
                      <PrivacyBadge privacy={selectedContext.privacy} />
                      <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 capitalize">
                        {selectedContext.kind}
                      </span>
                      {selectedContext.isDemoSeed && (
                        <span className="rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-mono text-amber-800">
                          DEMO SEED DATA
                        </span>
                      )}
                    </div>
                    <div className="mt-1 font-mono text-xs text-indigo-700">
                      {selectedContext.path}
                    </div>
                    {selectedContext.description && (
                      <p className="mt-2 text-xs text-slate-600">
                        {selectedContext.description}
                      </p>
                    )}
                  </div>
                  <div className="text-[11px] font-mono text-slate-400">
                    ID: {selectedContext.id}
                  </div>
                </div>

                {/* Policy Controls */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-100">
                  <div className="rounded-md border border-slate-200 bg-slate-50 p-3 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-navy-900 flex items-center gap-1.5">
                        <GitBranch className="h-3.5 w-3.5 text-teal-600" />
                        Parent Inheritance
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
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
                            ? 'border-teal-300 bg-teal-600 text-white hover:bg-teal-700'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {selectedContext.inheritParent ? 'Enabled' : 'Disabled'}
                      </button>
                    )}
                  </div>

                  <div className="rounded-md border border-slate-200 bg-slate-50 p-3 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-navy-900 flex items-center gap-1.5">
                        <Lock className="h-3.5 w-3.5 text-indigo-600" />
                        Privacy Policy
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Private prevents passive child inheritance
                      </div>
                    </div>
                    <select
                      value={selectedContext.privacy}
                      onChange={(e) => handleChangePrivacy(e.target.value)}
                      className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700"
                    >
                      <option value="private">Private</option>
                      <option value="restricted">Restricted</option>
                      <option value="shared">Shared</option>
                    </select>
                  </div>
                </div>

                {/* Provenance Bar */}
                <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-4 gap-y-1 pt-1">
                  <span>
                    Provenance:{' '}
                    <strong className="text-slate-700">
                      {selectedContext.provenance?.sourceType || 'manual'}
                    </strong>
                  </span>
                  <span>
                    Owner:{' '}
                    <code className="font-mono text-slate-700">
                      {selectedContext.ownerId}
                    </code>
                  </span>
                  <span>
                    Updated:{' '}
                    {new Date(selectedContext.updatedAt).toLocaleString()}
                  </span>
                </div>
              </div>

              {/* Context Entries */}
              <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                  <h3 className="text-sm font-semibold text-navy-900 flex items-center gap-2">
                    <FileText className="h-4 w-4 text-indigo-600" />
                    Context Entries ({selectedContext.entries?.length || 0})
                  </h3>
                  <button
                    onClick={() => setShowAddEntry((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-navy-900 hover:bg-slate-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Entry
                  </button>
                </div>

                {showAddEntry && (
                  <form
                    onSubmit={handleCreateEntry}
                    className="border-b border-slate-200 bg-slate-50 p-4 space-y-3"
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
                        className="sm:col-span-2 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                      <select
                        value={newEntry.sensitivity}
                        onChange={(e) =>
                          setNewEntry({ ...newEntry, sensitivity: e.target.value })
                        }
                        className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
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
                      className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <div className="flex items-center justify-between gap-3">
                      <input
                        type="text"
                        value={newEntry.tags}
                        onChange={(e) =>
                          setNewEntry({ ...newEntry, tags: e.target.value })
                        }
                        placeholder="Tags (comma-separated)"
                        className="flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                      <button
                        type="submit"
                        className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
                      >
                        Save Entry
                      </button>
                    </div>
                  </form>
                )}

                <div className="divide-y divide-slate-100">
                  {(selectedContext.entries || []).length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-500">
                      No entries in this context yet.
                    </div>
                  ) : (
                    selectedContext.entries.map((entry) => {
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
                                className="w-full rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold"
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
                                className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                              />
                              <div className="flex justify-end gap-2">
                                <button
                                  onClick={() => setEditingEntryId(null)}
                                  className="rounded border border-slate-200 px-2.5 py-1 text-xs text-slate-600"
                                >
                                  Cancel
                                </button>
                                <button
                                  onClick={() => handleSaveEditEntry(entry.id)}
                                  className="inline-flex items-center gap-1 rounded bg-teal-600 px-2.5 py-1 text-xs font-medium text-white"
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
                                  <h4 className="text-xs font-semibold text-navy-900">
                                    {entry.title}
                                  </h4>
                                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono text-slate-600">
                                    {entry.sensitivity}
                                  </span>
                                  {entry.provenance?.sourceType === 'promotion' && (
                                    <span className="rounded border border-teal-200 bg-teal-50 px-1.5 py-0.5 text-[10px] font-medium text-teal-800">
                                      Promoted from {entry.provenance.sourceContextPath}
                                    </span>
                                  )}
                                </div>
                                <button
                                  onClick={() => {
                                    setEditingEntryId(entry.id);
                                    setEditEntryDraft({
                                      title: entry.title,
                                      content: entry.content,
                                    });
                                  }}
                                  className="text-slate-400 hover:text-slate-700 p-1"
                                  title="Edit entry"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                              <p className="text-xs text-slate-700 leading-relaxed">
                                {entry.content}
                              </p>
                              <div className="flex items-center gap-2 flex-wrap text-[11px] text-slate-400">
                                {(entry.tags || []).map((tag) => (
                                  <span
                                    key={tag}
                                    className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.2 text-[10px] text-slate-600"
                                  >
                                    #{tag}
                                  </span>
                                ))}
                                <span className="font-mono ml-auto">
                                  {entry.id}
                                </span>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })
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
