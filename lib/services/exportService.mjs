import {
  AuthorizationError,
  ContextAuthorizationService,
} from '../authorization/contextLock.mjs';
import { AuditService } from './auditService.mjs';

export class ExportService {
  constructor(repository, authService = null, auditService = null) {
    this.repo = repository;
    this.audit = auditService || new AuditService(repository);
    this.authz = authService || new ContextAuthorizationService(repository, this.audit);
  }

  /**
   * Exports authorized context data (selected entries, selected contexts, or complete owner workspace)
   * as portable JSON or Markdown while preserving hierarchy, IDs, provenance, and timestamps.
   */
  async exportData({
    ownerId,
    ownerEmail = '',
    scopeType = 'workspace',
    contextIds = [],
    entryIds = [],
    includeDescendants = true,
    includeConversations = false,
    format = 'json',
  }) {
    const normalizedFormat = format === 'markdown' ? 'markdown' : 'json';
    const allOwnerContexts = await this.repo.listContextsByOwner(ownerId);
    const contextById = new Map(allOwnerContexts.map((c) => [c.id, c]));

    let exportedContexts = [];
    let exportedEntries = [];
    let exportedConversations = [];

    if (scopeType === 'entries') {
      if (!Array.isArray(entryIds) || entryIds.length === 0) {
        throw new AuthorizationError(
          'Select at least one entry to export.',
          'VALIDATION_ERROR',
          400
        );
      }
      const neededContextIds = new Set();
      for (const eid of entryIds) {
        const entry = await this.repo.getEntryById(eid);
        if (!entry) {
          throw new AuthorizationError(
            `Context entry "${eid}" not found.`,
            'ENTRY_NOT_FOUND',
            404
          );
        }
        if (entry.ownerId !== ownerId) {
          await this.audit.log({
            ownerId,
            eventType: 'CONTEXT_ACCESS_DENIED',
            severity: 'security',
            actorId: ownerId,
            targetContextId: entry.contextId,
            allowed: false,
            reason: 'Cross-owner entry export denied by Context Lock.',
          });
          throw new AuthorizationError(
            'Access denied: entry belongs to another owner.',
            'CROSS_OWNER_DENIED',
            403
          );
        }
        await this.authz.assertContextOwned(ownerId, entry.contextId);
        exportedEntries.push(entry);
        neededContextIds.add(entry.contextId);
      }
      exportedContexts = Array.from(neededContextIds)
        .map((cid) => contextById.get(cid))
        .filter(Boolean);
    } else if (scopeType === 'contexts') {
      if (!Array.isArray(contextIds) || contextIds.length === 0) {
        throw new AuthorizationError(
          'Select at least one context folder to export.',
          'VALIDATION_ERROR',
          400
        );
      }
      const selectedSet = new Set();
      for (const cid of contextIds) {
        const owned = await this.authz.assertContextOwned(ownerId, cid);
        selectedSet.add(owned.id);
      }

      if (includeDescendants) {
        let added = true;
        while (added) {
          added = false;
          for (const ctx of allOwnerContexts) {
            if (ctx.parentId && selectedSet.has(ctx.parentId) && !selectedSet.has(ctx.id)) {
              selectedSet.add(ctx.id);
              added = true;
            }
          }
        }
      }

      exportedContexts = allOwnerContexts.filter((c) => selectedSet.has(c.id));
      const allOwnerEntries = await this.repo.listEntriesByOwner(ownerId);
      exportedEntries = allOwnerEntries.filter((e) => selectedSet.has(e.contextId));

      if (includeConversations) {
        const allConvs = await this.repo.listImportedConversationsByOwner(ownerId, 200);
        exportedConversations = allConvs.filter((c) => selectedSet.has(c.contextId));
      }
    } else {
      // Full authorized owner workspace
      exportedContexts = allOwnerContexts;
      exportedEntries = await this.repo.listEntriesByOwner(ownerId);
      if (includeConversations) {
        exportedConversations = await this.repo.listImportedConversationsByOwner(ownerId, 200);
      }
    }

    const pathLookup = new Map(allOwnerContexts.map((c) => [c.id, c.path]));
    const exportedAt = new Date().toISOString();
    const dateStamp = exportedAt.slice(0, 10);

    const payload = {
      format: 'context-fabric-export-v1',
      exportedAt,
      owner: {
        ownerId,
        email: ownerEmail || null,
      },
      scope: {
        type: scopeType,
        contextCount: exportedContexts.length,
        entryCount: exportedEntries.length,
        conversationCount: exportedConversations.length,
      },
      contexts: exportedContexts.map((c) => ({
        id: c.id,
        parentId: c.parentId,
        name: c.name,
        slug: c.slug,
        path: c.path,
        kind: c.kind,
        privacy: c.privacy,
        inheritParent: Boolean(c.inheritParent),
        description: c.description || '',
        provenance: c.provenance || null,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
      })),
      entries: exportedEntries.map((e) => ({
        id: e.id,
        contextId: e.contextId,
        contextPath: pathLookup.get(e.contextId) || null,
        title: e.title,
        content: e.content,
        tags: e.tags || [],
        sensitivity: e.sensitivity || 'standard',
        provenance: e.provenance || null,
        createdAt: e.createdAt,
        updatedAt: e.updatedAt,
      })),
      ...(includeConversations ? { importedConversations: exportedConversations } : {}),
    };

    await this.audit.log({
      ownerId,
      eventType: 'CONTEXT_EXPORTED',
      severity: 'info',
      actorId: ownerId,
      allowed: true,
      reason: `Exported ${exportedEntries.length} entry(s) across ${exportedContexts.length} context(s) (${scopeType}, ${normalizedFormat}).`,
      metadata: {
        scopeType,
        format: normalizedFormat,
        contextCount: exportedContexts.length,
        entryCount: exportedEntries.length,
      },
    });

    const slugHint =
      exportedContexts.length === 1
        ? exportedContexts[0].path.replace(/[^a-z0-9-]+/gi, '-')
        : scopeType;

    if (normalizedFormat === 'markdown') {
      const md = formatExportAsMarkdown(payload);
      return {
        fileName: `context-fabric-${slugHint}-${dateStamp}.md`,
        mimeType: 'text/markdown; charset=utf-8',
        content: md,
        summary: payload.scope,
      };
    }

    return {
      fileName: `context-fabric-${slugHint}-${dateStamp}.json`,
      mimeType: 'application/json; charset=utf-8',
      content: JSON.stringify(payload, null, 2),
      summary: payload.scope,
    };
  }
}

function formatExportAsMarkdown(payload) {
  const lines = [
    `# Context Fabric Portable Export`,
    ``,
    `- **Format:** \`${payload.format}\``,
    `- **Exported At:** \`${payload.exportedAt}\``,
    `- **Owner ID:** \`${payload.owner.ownerId}\``,
    `- **Scope:** \`${payload.scope.type}\` (${payload.scope.contextCount} contexts, ${payload.scope.entryCount} entries)`,
    ``,
    `---`,
    ``,
  ];

  const entriesByCtx = new Map();
  for (const e of payload.entries) {
    if (!entriesByCtx.has(e.contextId)) entriesByCtx.set(e.contextId, []);
    entriesByCtx.get(e.contextId).push(e);
  }

  for (const ctx of payload.contexts) {
    lines.push(`## ${ctx.path} (${ctx.name})`);
    lines.push(
      `- **ID:** \`${ctx.id}\` | **Kind:** \`${ctx.kind}\` | **Privacy:** \`${ctx.privacy}\` | **Inherit Parent:** \`${ctx.inheritParent}\``
    );
    if (ctx.description) lines.push(`- **Description:** ${ctx.description}`);
    lines.push(``);

    const list = entriesByCtx.get(ctx.id) || [];
    if (list.length === 0) {
      lines.push(`_No entries exported for this context._`);
      lines.push(``);
    } else {
      for (const e of list) {
        lines.push(`### ${e.title}`);
        lines.push(
          `- **Entry ID:** \`${e.id}\` | **Sensitivity:** \`${e.sensitivity}\` | **Source:** \`${e.provenance?.sourceType || 'manual'}\` | **Updated:** \`${e.updatedAt || e.createdAt}\``
        );
        if (e.tags?.length) {
          lines.push(`- **Tags:** ${e.tags.map((t) => `\`${t}\``).join(', ')}`);
        }
        lines.push(``);
        lines.push(e.content);
        lines.push(``);
      }
    }
  }

  return lines.join('\n');
}
