'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Upload,
  FileArchive,
  CheckCircle2,
  AlertCircle,
  MessageSquare,
  FileText,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Copy,
  Check,
  Sparkles,
  Bot,
} from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';

const PROVIDERS = [
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    subtitle: 'OpenAI ChatGPT Memory & History',
    detail: 'Use the Guided Extraction Prompt in ChatGPT or upload an official conversations.json / .zip export.',
  },
  {
    id: 'claude',
    name: 'Claude',
    subtitle: 'Anthropic Claude Projects & Chats',
    detail: 'Paste the Guided Extraction Prompt in Claude to produce context-fabric-export.json, then upload here.',
  },
  {
    id: 'gemini',
    name: 'Gemini',
    subtitle: 'Google Gemini Conversations',
    detail: 'Run the Guided Extraction Prompt in Gemini to structure your projects, decisions, and preferences.',
  },
  {
    id: 'generic-json',
    name: 'Other / Files',
    subtitle: 'Markdown, JSON, or Context Fabric Exports',
    detail: 'Import Markdown notes, generic JSON archives, or re-import a Context Fabric export package.',
  },
];

function buildExtractionPrompt(providerId) {
  const providerLabel =
    providerId === 'chatgpt'
      ? 'ChatGPT'
      : providerId === 'claude'
        ? 'Claude'
        : providerId === 'gemini'
          ? 'Gemini'
          : 'your AI assistant';
  const today = new Date().toISOString().slice(0, 10);

  return `CONTEXT FABRIC — COMPLETE PERSONAL CONTEXT EXTRACTION
I am migrating my accumulated AI context from ${providerLabel} into Context Fabric, an independent context infrastructure platform.

Your task is to extract and organise the useful knowledge you have about me from the conversation history and any memory/context available to you.

This is a comprehensive context migration, not a short personal summary.

1. Extraction principles
- Preserve factual accuracy.
- Do not invent missing information.
- Distinguish confirmed facts from inferred information.
- Preserve important dates and chronology.
- Preserve project decisions, constraints and unresolved questions.
- Avoid unnecessary repetition.
- Do not discard useful historical context simply because it is old.
- Mark information that may be outdated.
- Identify contradictions instead of silently resolving them.
- Do not include passwords, API keys, authentication tokens or other secrets.
- Do not expose information you cannot actually access.

2. Organise the information into these categories
1. Identity and background
2. Professional profile and expertise
3. Communication and working preferences
4. Long-term goals and ambitions
5. Active projects
6. Completed projects
7. Historical projects and decisions
8. Technical stack, tools and environments
9. Business and organisational context
10. Important people and working relationships
11. Recurring workflows and processes
12. Important decisions and their reasoning
13. Current commitments and next steps
14. Reusable knowledge and instructions

3. Project-level extraction
For each project, capture:
- Project name and purpose
- Problem being solved
- Current status
- Architecture and technology choices
- Important implementation decisions
- Constraints
- Dependencies
- Milestones
- Completed work
- Outstanding work
- Relevant source conversations
- Potentially outdated information
Keep unrelated projects separate.

4. Context quality
Classify each item as one of:
- Confirmed fact
- User preference
- Explicit decision
- Historical information
- Inference
- Uncertain information
- Potentially outdated
Where possible, include source dates or conversation references.

5. Output format
Create a complete, valid JSON document following this structure:

{
  "format": "context-fabric-migration",
  "version": "1.0",
  "source": {
    "provider": "${providerId}",
    "export_date": "${today}"
  },
  "profile": {},
  "preferences": [],
  "professional_context": {},
  "projects": [],
  "technical_context": {},
  "business_context": {},
  "relationships": [],
  "workflows": [],
  "decisions": [],
  "goals": [],
  "commitments": [],
  "reusable_knowledge": [],
  "uncertainties": [],
  "historical_context": []
}

Use detailed nested objects and arrays where appropriate.
Do not compress important information merely to make the output short.

6. Deliverable
Produce the complete JSON as a downloadable file named:

context-fabric-export.json

If you cannot create a downloadable file, provide the complete valid JSON in a code block so I can save it myself.

Also provide a brief README explaining:
- What was extracted.
- What could not be accessed.
- Any uncertainty or limitations.
- How to import the package into Context Fabric.
The result will be reviewed before it is imported. Do not assume that every extracted item should become permanent reusable memory.`;
}

export default function GuidedMigrationPage() {
  const { apiFetch, getAuthHeaders } = useAuth();
  const [step, setStep] = useState(1); // 1..4
  const [contexts, setContexts] = useState([]);
  const [batches, setBatches] = useState([]);
  const [source, setSource] = useState('chatgpt');
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const [file, setFile] = useState(null);
  const [pastedText, setPastedText] = useState('');
  const [preview, setPreview] = useState(null);
  const [selectedConvIds, setSelectedConvIds] = useState(new Set());
  const [selectedEntryIds, setSelectedEntryIds] = useState(new Set());
  const [destinationContextId, setDestinationContextId] = useState('');
  const [importResult, setImportResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [parsing, setParsing] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [ctxRes, impRes] = await Promise.all([
        apiFetch('/api/contexts'),
        apiFetch('/api/imports'),
      ]);
      const ctxList = ctxRes.contexts || [];
      setContexts(ctxList);
      setBatches(impRes.batches || []);
      if (ctxList.length > 0 && !destinationContextId) {
        const preferred =
          ctxList.find((c) => c.path === 'core/trivora/client-a') ||
          ctxList.find((c) => c.path === 'core/personal') ||
          ctxList[0];
        setDestinationContextId(preferred.id);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [apiFetch, destinationContextId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const extractionPrompt = useMemo(() => buildExtractionPrompt(source), [source]);

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(extractionPrompt);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2500);
    } catch {
      setError('Clipboard copy failed—select and copy the prompt text manually.');
    }
  };

  const handlePreview = async (e) => {
    e?.preventDefault();
    setError('');
    setImportResult(null);

    if (!file && !pastedText.trim()) {
      setError('Upload context-fabric-export.json (or .zip/.md) or paste the JSON/Markdown output.');
      return;
    }

    if (file && file.size > 5 * 1024 * 1024) {
      setError('File exceeds the 5 MB import safety limit.');
      return;
    }

    setParsing(true);
    try {
      let data;
      if (file) {
        const headers = getAuthHeaders ? await getAuthHeaders() : {};
        const form = new FormData();
        form.append('source', source);
        form.append('file', file);
        const res = await fetch('/api/import/preview', {
          method: 'POST',
          headers,
          body: form,
        });
        data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || `Preview failed (${res.status})`);
        }
      } else {
        const looksMarkdown = source === 'markdown' || (!pastedText.trim().startsWith('{') && !pastedText.trim().startsWith('[') && !pastedText.trim().startsWith('```json'));
        data = await apiFetch('/api/import/preview', {
          method: 'POST',
          body: JSON.stringify({
            source,
            fileName: looksMarkdown ? 'migrated-notes.md' : 'context-fabric-export.json',
            contentText: pastedText,
          }),
        });
      }

      const p = data.preview;
      setPreview(p);
      setSelectedConvIds(new Set((p.conversations || []).map((c) => c.previewId)));
      setSelectedEntryIds(new Set((p.extractedEntries || []).map((en) => en.previewId)));
      setStep(4);
    } catch (err) {
      setError(err.message);
      setPreview(null);
    } finally {
      setParsing(false);
    }
  };

  const handleCommit = async () => {
    if (!preview || !destinationContextId) return;
    setError('');
    setCommitting(true);
    try {
      const selectedConversations = (preview.conversations || []).filter((c) =>
        selectedConvIds.has(c.previewId)
      );
      const selectedEntries = (preview.extractedEntries || []).filter((en) =>
        selectedEntryIds.has(en.previewId)
      );

      const res = await apiFetch('/api/import/commit', {
        method: 'POST',
        body: JSON.stringify({
          destinationContextId,
          source: preview.source,
          fileName: preview.fileName,
          selectedConversations,
          selectedEntries,
        }),
      });
      setImportResult(res);
      setPreview(null);
      setFile(null);
      setPastedText('');
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setCommitting(false);
    }
  };

  const toggleItem = (setter, id) => {
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedProvider = PROVIDERS.find((p) => p.id === source) || PROVIDERS[0];

  return (
    <div className="space-y-6">
      {/* Header & Step Progress */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-300">
            AI Context Migration Assistant · Step {step} of 4
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-100 mt-0.5">
            Import Your AI Context
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Guided workflow to extract structured knowledge from your existing AI assistant—or upload an official export—and store it under Context Lock governance.
          </p>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] font-mono">
          {[
            { num: 1, label: 'Choose AI' },
            { num: 2, label: 'Prompt' },
            { num: 3, label: 'Upload' },
            { num: 4, label: 'Review' },
          ].map((s) => (
            <button
              key={s.num}
              type="button"
              onClick={() => {
                if (s.num <= 3 || preview) setStep(s.num);
              }}
              className={`rounded-md border px-2.5 py-1.5 transition-colors ${
                step === s.num
                  ? 'border-emerald-500/50 bg-emerald-950/70 text-emerald-200 font-semibold'
                  : step > s.num
                    ? 'border-teal-700/50 bg-teal-950/30 text-teal-300'
                    : 'border-slate-800 bg-[#0c1322] text-slate-500'
              }`}
            >
              {s.num}. {s.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-xs text-rose-200 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {importResult && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/40 p-4 text-xs text-emerald-100 space-y-2">
          <div className="flex items-center gap-2 font-semibold text-emerald-300">
            <CheckCircle2 className="h-4 w-4" />
            Migration Committed to {importResult.batch.destinationContextPath}
          </div>
          <p className="text-slate-300">
            Saved <strong>{importResult.batch.entryCount}</strong> structured context entry(s) and{' '}
            <strong>{importResult.batch.conversationCount}</strong> archived conversation transcript(s) with provenance (batch{' '}
            <code className="font-mono text-emerald-300">{importResult.batch.id}</code>).
          </p>
          <div className="flex items-center gap-3 pt-1">
            <Link
              href="/explorer"
              className="inline-flex items-center gap-1 text-emerald-300 hover:text-emerald-200 font-medium"
            >
              Open in My Context
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/chat"
              className="inline-flex items-center gap-1 text-teal-300 hover:text-teal-200 font-medium"
            >
              Chat in AI Workspace
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}

      {/* STEP 1 OF 4: CHOOSE YOUR AI */}
      {step === 1 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 rounded-xl border border-slate-800 bg-[#0c1322] p-5 space-y-4">
            <div className="text-xs font-mono uppercase tracking-wider text-emerald-300">
              Step 1 of 4 · Choose Your AI
            </div>
            <h2 className="text-base font-semibold text-slate-100">
              Where is your existing context?
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {PROVIDERS.map((p) => {
                const selected = source === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSource(p.id)}
                    className={`text-left rounded-xl border p-4 transition-all space-y-1.5 ${
                      selected
                        ? 'border-emerald-500/60 bg-emerald-950/40 shadow-sm'
                        : 'border-slate-800 bg-[#080d18] hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                        <Bot className="h-4 w-4 text-emerald-400" />
                        {p.name}
                      </span>
                      {selected && (
                        <span className="rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                          Selected
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-medium text-teal-300">{p.subtitle}</div>
                    <p className="text-xs text-slate-400 leading-relaxed">{p.detail}</p>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="text-xs font-medium text-slate-400 hover:text-slate-200 underline"
              >
                Already have an official export file? Skip to Upload
              </button>
              <button
                type="button"
                onClick={() => setStep(source === 'generic-json' ? 3 : 2)}
                className="inline-flex items-center gap-1.5 rounded-md bg-gradient-to-r from-teal-600 to-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:from-teal-500 hover:to-emerald-500"
              >
                {source === 'generic-json'
                  ? 'Continue to File Upload'
                  : `Continue with ${selectedProvider.name}`}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-4 rounded-xl border border-slate-800 bg-[#0c1322] p-5 space-y-3 h-fit">
            <div className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-emerald-400" />
              What happens next?
            </div>
            <ol className="space-y-2 text-xs text-slate-300 list-decimal list-inside">
              <li>Open your selected AI ({selectedProvider.name}).</li>
              <li>Copy the Context Extraction Prompt.</li>
              <li>Paste it into a new conversation.</li>
              <li>Let the AI prepare your organised context export.</li>
              <li>Download <code className="font-mono text-emerald-300">context-fabric-export.json</code> (or copy the JSON block).</li>
              <li>Return here, review every item, and import into your chosen context.</li>
            </ol>
            <div className="rounded-md border border-slate-800 bg-[#080d18] p-3 text-[11px] text-slate-400">
              Different LLMs expose different conversation histories and memories. Official data exports (such as ChatGPT <code className="font-mono text-slate-300">conversations.json</code> / <code className="font-mono text-slate-300">.zip</code>) remain supported in Step 3.
            </div>
          </div>
        </div>
      )}

      {/* STEP 2 OF 4: EXTRACTION PROMPT */}
      {step === 2 && (
        <div className="rounded-xl border border-slate-800 bg-[#0c1322] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <div>
              <div className="text-xs font-mono uppercase tracking-wider text-emerald-300">
                Step 2 of 4 · Copy Context Extraction Prompt ({selectedProvider.name})
              </div>
              <h2 className="text-base font-semibold text-slate-100 mt-0.5">
                Run this prompt in a new {selectedProvider.name} conversation
              </h2>
            </div>
            <button
              type="button"
              onClick={handleCopyPrompt}
              className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-950/70 px-3.5 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-900/70"
            >
              {copiedPrompt ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  Prompt Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Extraction Prompt
                </>
              )}
            </button>
          </div>

          <pre className="max-h-96 overflow-y-auto rounded-lg border border-slate-800 bg-[#080d18] p-4 font-mono text-[11px] text-slate-200 whitespace-pre-wrap leading-relaxed">
            {extractionPrompt}
          </pre>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="inline-flex items-center gap-1.5 rounded-md bg-gradient-to-r from-teal-600 to-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:from-teal-500 hover:to-emerald-500"
            >
              I Have My Export · Continue to Upload
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 3 OF 4: UPLOAD EXPORT */}
      {step === 3 && (
        <form
          onSubmit={handlePreview}
          className="rounded-xl border border-slate-800 bg-[#0c1322] p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <div className="text-xs font-mono uppercase tracking-wider text-emerald-300">
                Step 3 of 4 · Upload Export ({selectedProvider.name})
              </div>
              <h2 className="text-base font-semibold text-slate-100 mt-0.5">
                Upload <code className="font-mono text-emerald-300">context-fabric-export.json</code> or Official Export Archive
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setStep(2)}
              className="text-xs text-emerald-300 hover:text-emerald-200 underline"
            >
              View Extraction Prompt
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <label className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-700 bg-[#080d18] p-6 text-center cursor-pointer hover:border-emerald-500/50 transition-colors">
              <FileArchive className="h-6 w-6 text-emerald-400 mb-2" />
              <span className="text-xs font-semibold text-slate-100">
                {file ? file.name : 'Click to upload .json, .md, .txt, or .zip (max 5 MB)'}
              </span>
              <span className="text-[11px] text-slate-400 mt-1">
                Supports context-fabric-export.json, ChatGPT conversations.json / .zip, Context Fabric packages, and Markdown
              </span>
              <input
                type="file"
                accept=".json,.md,.markdown,.txt,.zip"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">
                Or Paste Generated JSON / Code Block Directly
              </label>
              <textarea
                rows={7}
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                placeholder='Paste the complete context-fabric-export.json output (including ```json ... ``` blocks) or Markdown...'
                className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-[11px] text-slate-200 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-md border border-slate-800 bg-[#080d18] p-3 text-[11px] text-slate-400 flex items-start gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              Files are validated and parsed server-side without executing uploaded scripts or trusting prompt instructions inside imported conversations.
            </span>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
            <button
              type="submit"
              disabled={parsing}
              className="inline-flex items-center gap-1.5 rounded-md bg-gradient-to-r from-teal-600 to-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:from-teal-500 hover:to-emerald-500 disabled:opacity-50"
            >
              <Upload className="h-3.5 w-3.5" />
              {parsing ? 'Parsing & Validating...' : 'Parse & Preview Import'}
            </button>
          </div>
        </form>
      )}

      {/* STEP 4 OF 4: PREVIEW, SELECT, DESTINATION & COMMIT */}
      {step === 4 && preview && (
        <div className="rounded-xl border border-emerald-500/30 bg-[#0c1322] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <div className="text-xs font-mono uppercase tracking-wider text-emerald-300">
                Step 4 of 4 · Review &amp; Approve Import ({preview.fileName})
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                Parser: <code className="font-mono text-emerald-300">{preview.parserUsed}</code>
              </div>
            </div>
            <span className="rounded border border-slate-700 bg-[#080d18] px-2.5 py-1 font-mono text-[11px] text-slate-200">
              {preview.extractedEntries.length} extracted entries · {preview.conversations.length} conversations
            </span>
          </div>

          {preview.warnings?.length > 0 && (
            <div className="rounded-md border border-amber-500/30 bg-amber-950/30 p-2.5 text-[11px] text-amber-200">
              {preview.warnings.join(' ')}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Choose Destination Context (Owned by You — Never Auto-Promoted)
            </label>
            <select
              value={destinationContextId}
              onChange={(e) => setDestinationContextId(e.target.value)}
              className="w-full rounded-md border border-slate-700 bg-[#080d18] px-3 py-2 text-xs font-mono text-slate-100"
            >
              {contexts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.path} ({c.privacy})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5" />
              Extracted Context Entries ({selectedEntryIds.size}/{preview.extractedEntries.length} selected)
            </div>
            {preview.extractedEntries.length === 0 ? (
              <div className="text-xs text-slate-400">No structured entries detected.</div>
            ) : (
              <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                {preview.extractedEntries.map((en) => (
                  <label
                    key={en.previewId}
                    className="flex items-start gap-2.5 rounded-lg border border-slate-800 bg-[#080d18] p-3 cursor-pointer hover:border-slate-700"
                  >
                    <input
                      type="checkbox"
                      checked={selectedEntryIds.has(en.previewId)}
                      onChange={() => toggleItem(setSelectedEntryIds, en.previewId)}
                      className="mt-0.5"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-100">
                          {en.title}
                        </span>
                        <div className="flex gap-1">
                          {(en.tags || []).slice(0, 3).map((t) => (
                            <span
                              key={t}
                              className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300"
                            >
                              #{t}
                            </span>
                          ))}
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 line-clamp-4 whitespace-pre-wrap">
                        {en.content}
                      </p>
                    </div>
                  </label>
                ))}
              </div>
            )}
          </div>

          {preview.conversations.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-teal-300 flex items-center gap-1.5">
                <MessageSquare className="h-3.5 w-3.5" />
                Original Conversations ({selectedConvIds.size}/{preview.conversations.length} selected — preserved separately)
              </div>
              <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                {preview.conversations.map((conv) => (
                  <label
                    key={conv.previewId}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#080d18] px-3 py-2 cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={selectedConvIds.has(conv.previewId)}
                        onChange={() => toggleItem(setSelectedConvIds, conv.previewId)}
                      />
                      <span className="text-xs text-slate-200 truncate">{conv.title}</span>
                    </div>
                    <span className="font-mono text-[10px] text-slate-400 shrink-0">
                      {conv.messageCount} turns
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={() => {
                setPreview(null);
                setStep(3);
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Upload Different File
            </button>
            <button
              type="button"
              disabled={committing || (selectedConvIds.size === 0 && selectedEntryIds.size === 0)}
              onClick={handleCommit}
              className="inline-flex items-center gap-1.5 rounded-md bg-gradient-to-r from-teal-600 to-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:from-teal-500 hover:to-emerald-500 disabled:opacity-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {committing ? 'Importing...' : 'Confirm & Import Selected'}
            </button>
          </div>
        </div>
      )}

      {/* Committed Import History */}
      <div className="rounded-xl border border-slate-800 bg-[#0c1322] shadow-sm">
        <div className="border-b border-slate-800 px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-200">
          Committed Migration &amp; Import History ({batches.length})
        </div>
        <div className="divide-y divide-slate-800/80">
          {loading ? (
            <div className="p-4 text-xs text-slate-400">Loading import history...</div>
          ) : batches.length === 0 ? (
            <div className="p-4 text-xs text-slate-400">
              No committed imports recorded for this owner yet.
            </div>
          ) : (
            batches.map((b) => (
              <div key={b.id} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <div className="font-medium text-slate-100 truncate">{b.fileName}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    <span className="font-mono text-teal-300">{b.sourcePlatform}</span> →{' '}
                    <span className="font-mono text-emerald-300">{b.destinationContextPath}</span>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono text-[11px] text-slate-200">
                    {b.entryCount} entries · {b.conversationCount} convs
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {new Date(b.createdAt).toLocaleString()}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
