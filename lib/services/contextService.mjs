import { generateId } from '../storage/repository.mjs';
import {
  AuthorizationError,
  ContextAuthorizationService,
} from '../authorization/contextLock.mjs';
import { AuditService } from './auditService.mjs';

const VALID_PRIVACY = new Set(['private', 'restricted', 'shared']);
const VALID_KINDS = new Set([
  'root',
  'identity',
  'company',
  'client',
  'project',
  'workspace',
]);

export function normalizeSlug(input) {
  return String(input || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export class ContextService {
  constructor(repository, authService = null, auditService = null) {
    this.repo = repository;
    this.audit = auditService || new AuditService(repository);
    this.authz = authService || new ContextAuthorizationService(repository, this.audit);
  }

  async listOwnerHierarchy(ownerId) {
    const [contexts, entries, importedConversations] = await Promise.all([
      this.repo.listContextsByOwner(ownerId),
      this.repo.listEntriesByOwner(ownerId),
      this.repo.listImportedConversationsByOwner(ownerId, 200),
    ]);

    const entriesByContext = new Map();
    for (const entry of entries) {
      if (!entriesByContext.has(entry.contextId)) {
        entriesByContext.set(entry.contextId, []);
      }
      entriesByContext.get(entry.contextId).push(entry);
    }

    const convsByContext = new Map();
    for (const conv of importedConversations) {
      if (!convsByContext.has(conv.contextId)) {
        convsByContext.set(conv.contextId, []);
      }
      convsByContext.get(conv.contextId).push(conv);
    }

    return contexts.map((ctx) => ({
      ...ctx,
      entries: entriesByContext.get(ctx.id) || [],
      entryCount: (entriesByContext.get(ctx.id) || []).length,
      importedConversations: convsByContext.get(ctx.id) || [],
      importedConversationCount: (convsByContext.get(ctx.id) || []).length,
    }));
  }

  async getContextDetails(ownerId, contextId) {
    const context = await this.authz.assertContextOwned(ownerId, contextId);
    const [entries, importedConversations] = await Promise.all([
      this.repo.listEntriesByContext(context.id),
      this.repo.listImportedConversationsByContext(context.id),
    ]);
    return { ...context, entries, importedConversations };
  }

  async createContext({
    ownerId,
    parentId = null,
    name,
    slug: rawSlug,
    description = '',
    kind = 'workspace',
    privacy = 'private',
    inheritParent = false,
  }) {
    const cleanName = String(name || '').trim();
    if (!cleanName) {
      throw new AuthorizationError('Context name is required.', 'VALIDATION_ERROR', 400);
    }

    const slug = normalizeSlug(rawSlug || cleanName);
    if (!slug) {
      throw new AuthorizationError(
        'Context slug must contain alphanumeric characters.',
        'VALIDATION_ERROR',
        400
      );
    }

    const normalizedPrivacy = VALID_PRIVACY.has(privacy) ? privacy : 'private';
    const normalizedKind = VALID_KINDS.has(kind) ? kind : 'workspace';

    let parent = null;
    let fullPath = slug;

    if (parentId) {
      parent = await this.authz.assertContextOwned(ownerId, parentId);
      fullPath = `${parent.path}/${slug}`;
    }

    const existing = await this.repo.getContextByPath(ownerId, fullPath);
    if (existing) {
      throw new AuthorizationError(
        `A context already exists at path "${fullPath}".`,
        'DUPLICATE_CONTEXT_PATH',
        409
      );
    }

    const now = new Date().toISOString();
    const context = {
      id: generateId('ctx'),
      ownerId,
      parentId: parent ? parent.id : null,
      name: cleanName,
      slug,
      path: fullPath,
      description: String(description || '').trim(),
      kind: parent ? normalizedKind : 'root',
      privacy: normalizedPrivacy,
      inheritParent: parent ? Boolean(inheritParent) : false,
      isDemoSeed: false,
      provenance: {
        createdBy: ownerId,
        sourceType: 'manual',
        createdAt: now,
      },
      createdAt: now,
      updatedAt: now,
    };

    await this.repo.createContext(context);

    await this.audit.log({
      ownerId,
      eventType: 'CONTEXT_CREATED',
      severity: 'info',
      actorId: ownerId,
      contextId: context.id,
      contextPath: context.path,
      allowed: true,
      reason: `Created context "${context.path}" (privacy: ${context.privacy}, inheritParent: ${context.inheritParent}).`,
    });

    return { ...context, entries: [] };
  }

  async updateContextSettings({ ownerId, contextId, name, description, privacy, inheritParent }) {
    const existing = await this.authz.authorizeContextWrite({ ownerId, contextId });

    const patch = {};
    if (typeof name === 'string' && name.trim()) {
      patch.name = name.trim();
    }
    if (typeof description === 'string') {
      patch.description = description.trim();
    }
    if (typeof privacy === 'string' && VALID_PRIVACY.has(privacy)) {
      patch.privacy = privacy;
    }
    if (typeof inheritParent === 'boolean') {
      patch.inheritParent = existing.parentId ? inheritParent : false;
    }

    const updated = await this.repo.updateContext(contextId, patch);

    await this.audit.log({
      ownerId,
      eventType: 'CONTEXT_UPDATED',
      severity: 'info',
      actorId: ownerId,
      contextId: updated.id,
      contextPath: updated.path,
      allowed: true,
      reason: `Updated context settings for "${updated.path}" (privacy: ${updated.privacy}, inheritParent: ${updated.inheritParent}).`,
      metadata: patch,
    });

    return updated;
  }

  async createEntry({
    ownerId,
    contextId,
    title,
    content,
    tags = [],
    sensitivity = 'standard',
  }) {
    const context = await this.authz.authorizeContextWrite({ ownerId, contextId });

    const cleanTitle = String(title || '').trim();
    const cleanContent = String(content || '').trim();
    if (!cleanTitle || !cleanContent) {
      throw new AuthorizationError(
        'Entry title and content are required.',
        'VALIDATION_ERROR',
        400
      );
    }

    const now = new Date().toISOString();
    const entry = {
      id: generateId('ent'),
      ownerId,
      contextId: context.id,
      title: cleanTitle,
      content: cleanContent,
      tags: Array.isArray(tags)
        ? tags.map((t) => String(t).trim()).filter(Boolean)
        : [],
      sensitivity: ['standard', 'confidential', 'secret'].includes(sensitivity)
        ? sensitivity
        : 'standard',
      isDemoSeed: false,
      provenance: {
        createdBy: ownerId,
        sourceType: 'manual',
        sourceContextId: context.id,
        sourceContextPath: context.path,
      },
      createdAt: now,
      updatedAt: now,
    };

    await this.repo.createEntry(entry);

    await this.audit.log({
      ownerId,
      eventType: 'ENTRY_CREATED',
      severity: 'info',
      actorId: ownerId,
      contextId: context.id,
      contextPath: context.path,
      allowed: true,
      reason: `Added entry "${entry.title}" to "${context.path}".`,
      metadata: { entryId: entry.id },
    });

    return entry;
  }

  async updateEntry({ ownerId, entryId, title, content, tags, sensitivity }) {
    const existing = await this.repo.getEntryById(entryId);
    if (!existing) {
      throw new AuthorizationError('Context entry not found.', 'ENTRY_NOT_FOUND', 404);
    }
    const context = await this.authz.authorizeContextWrite({
      ownerId,
      contextId: existing.contextId,
    });
    if (existing.ownerId !== ownerId) {
      throw new AuthorizationError('Access denied.', 'CROSS_OWNER_DENIED', 403);
    }

    const patch = {};
    if (typeof title === 'string' && title.trim()) patch.title = title.trim();
    if (typeof content === 'string' && content.trim()) patch.content = content.trim();
    if (Array.isArray(tags)) {
      patch.tags = tags.map((t) => String(t).trim()).filter(Boolean);
    }
    if (
      typeof sensitivity === 'string' &&
      ['standard', 'confidential', 'secret'].includes(sensitivity)
    ) {
      patch.sensitivity = sensitivity;
    }

    const updated = await this.repo.updateEntry(entryId, patch);

    await this.audit.log({
      ownerId,
      eventType: 'ENTRY_UPDATED',
      severity: 'info',
      actorId: ownerId,
      contextId: context.id,
      contextPath: context.path,
      allowed: true,
      reason: `Updated entry "${updated.title}" in "${context.path}".`,
      metadata: { entryId: updated.id },
    });

    return updated;
  }

  async deleteEntry({ ownerId, entryId }) {
    const existing = await this.repo.getEntryById(entryId);
    if (!existing) {
      throw new AuthorizationError('Context entry not found.', 'ENTRY_NOT_FOUND', 404);
    }
    if (existing.ownerId !== ownerId) {
      await this.audit.log({
        ownerId,
        eventType: 'CONTEXT_ACCESS_DENIED',
        severity: 'security',
        actorId: ownerId,
        targetContextId: existing.contextId,
        allowed: false,
        reason: 'Cross-owner entry deletion denied.',
      });
      throw new AuthorizationError('Access denied.', 'CROSS_OWNER_DENIED', 403);
    }
    const context = await this.authz.authorizeContextWrite({
      ownerId,
      contextId: existing.contextId,
    });

    await this.repo.deleteEntry(entryId);

    await this.audit.log({
      ownerId,
      eventType: 'ENTRY_DELETED',
      severity: 'info',
      actorId: ownerId,
      contextId: context.id,
      contextPath: context.path,
      allowed: true,
      reason: `Deleted entry "${existing.title}" from "${context.path}".`,
      metadata: { entryId: existing.id },
    });

    return { deleted: true, entryId };
  }

  async deleteContext({ ownerId, contextId }) {
    const existing = await this.authz.authorizeContextWrite({ ownerId, contextId });
    if (!existing.parentId) {
      throw new AuthorizationError(
        'Cannot delete root context.',
        'CANNOT_DELETE_ROOT',
        400
      );
    }

    const allContexts = await this.repo.listContextsByOwner(ownerId);
    const hasChildren = allContexts.some((c) => c.parentId === existing.id);
    if (hasChildren) {
      throw new AuthorizationError(
        `Cannot delete "${existing.path}" while child contexts exist. Delete or move child contexts first.`,
        'CONTEXT_HAS_CHILDREN',
        409
      );
    }

    const entries = await this.repo.listEntriesByContext(existing.id);
    for (const entry of entries) {
      await this.repo.deleteEntry(entry.id);
    }
    await this.repo.deleteContext(existing.id);

    await this.audit.log({
      ownerId,
      eventType: 'CONTEXT_DELETED',
      severity: 'info',
      actorId: ownerId,
      contextId: existing.id,
      contextPath: existing.path,
      allowed: true,
      reason: `Deleted context "${existing.path}" and ${entries.length} contained entries.`,
      metadata: { deletedEntries: entries.length },
    });

    return { deleted: true, contextId: existing.id, path: existing.path };
  }
}
