'use client';

import React from 'react';
import Link from 'next/link';
import { Cpu, PlugZap, Terminal, Code2, Boxes, ArrowRight, CheckCircle2, Clock } from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';

export default function ConnectionsPage() {
  const { system } = useAuth();

  const connections = [
    {
      name: 'Google Gemini (@google/genai)',
      category: 'Model Provider · Built-in AI Workspace',
      status: system?.geminiConfigured ? 'active' : 'available',
      statusLabel: system?.geminiConfigured ? 'Active Provider' : 'Available (Key Required)',
      detail: `Powers the built-in AI Workspace using configurable GEMINI_MODEL (${system?.geminiModel || 'gemini-3.5-flash-lite'}). Strictly receives only Context Lock-authorized bundles.`,
      icon: Cpu,
      actionHref: '/chat',
      actionLabel: 'Open AI Workspace',
    },
    {
      name: 'ChatGPT',
      category: 'External LLM & Export Source',
      status: 'planned',
      statusLabel: 'Planned (Import Available Now)',
      detail: 'Direct live connection is planned for Phase 5. You can already import ChatGPT conversations.json / export.zip archives via Import Context.',
      icon: PlugZap,
      actionHref: '/import',
      actionLabel: 'Import ChatGPT Export',
    },
    {
      name: 'Anthropic Claude',
      category: 'External LLM Provider',
      status: 'planned',
      statusLabel: 'Planned',
      detail: 'Model-independent provider adapter and live Context Fabric connector planned for Phase 5. Fallback JSON/Markdown import is available in Import Context.',
      icon: PlugZap,
    },
    {
      name: 'Developer REST API (/v1/*)',
      category: 'Authenticated Platform Interface',
      status: 'planned',
      statusLabel: 'Planned (Phase 2)',
      detail: 'Public OpenAPI contract, scoped API keys, immediate token revocation, and /v1/retrieve endpoint for external applications.',
      icon: Terminal,
    },
    {
      name: 'JavaScript / TypeScript SDK',
      category: '@context-fabric/sdk',
      status: 'planned',
      statusLabel: 'Planned (Phase 3)',
      detail: 'First-class Node.js and TypeScript SDK enabling third-party apps and agents to retrieve Context Lock-authorized knowledge programmatically.',
      icon: Code2,
    },
    {
      name: 'MCP Integration',
      category: 'Model Context Protocol Server',
      status: 'planned',
      statusLabel: 'Planned (Phase 4)',
      detail: 'Exposes authorized Context Fabric tools and resources to compatible AI clients over MCP without copying private context into every tool.',
      icon: Boxes,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-100">
          Connections &amp; Ecosystem Roadmap
        </h1>
        <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
          Context Fabric connects human-owned context across models and applications. Active MVP capabilities and planned integrations are explicitly separated below.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {connections.map((item) => {
          const Icon = item.icon;
          const isActive = item.status === 'active';
          const isAvailable = item.status === 'available';

          return (
            <div
              key={item.name}
              className="rounded-xl border border-slate-800 bg-[#0c1322] p-5 shadow-sm flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-lg border ${
                        isActive
                          ? 'border-emerald-500/40 bg-emerald-950/60 text-emerald-300'
                          : isAvailable
                            ? 'border-amber-500/40 bg-amber-950/60 text-amber-300'
                            : 'border-slate-700 bg-[#080d18] text-slate-400'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <h2 className="text-sm font-semibold text-slate-100">{item.name}</h2>
                      <div className="text-[11px] text-slate-400">{item.category}</div>
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10px] font-semibold shrink-0 ${
                      isActive
                        ? 'border-emerald-500/40 bg-emerald-950/70 text-emerald-300'
                        : isAvailable
                          ? 'border-amber-500/40 bg-amber-950/70 text-amber-300'
                          : 'border-slate-700 bg-slate-900 text-slate-400'
                    }`}
                  >
                    {isActive ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      <Clock className="h-3 w-3" />
                    )}
                    {item.statusLabel}
                  </span>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">{item.detail}</p>
              </div>

              {item.actionHref && (
                <div>
                  <Link
                    href={item.actionHref}
                    className="inline-flex items-center gap-1 text-xs font-medium text-emerald-300 hover:text-emerald-200"
                  >
                    {item.actionLabel}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
