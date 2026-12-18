import { generateId } from '../storage/repository.mjs';
import { ContextAuthorizationService } from '../authorization/contextLock.mjs';
import { AuditService } from './auditService.mjs';
import { ImportValidationError, parseImportPayload } from '../import/importParser.mjs';

export class ImportService {
  constructor(repository, authService = null, auditService = null) {
    this.repo = repository;
    this.audit = auditService || new AuditService(repository);
    this.authz = authService || new ContextAuthorizationService(repository, this.audit);
  }

  async listImports(ownerId) {
    const [batches, conversations] = await Promise.all([
      this.repo.listImportBatchesByOwner(ownerId, 30),
      this.repo.listImportedConversationsByOwner(ownerId, 50),
    ]);
    return { batches, conversations };
  }

  async previewImport({ ownerId, source, fileName, buffer = null, contentText = '' }) {
    if (!ownerId) {
      throw new ImportValidationError('Authenticated owner required.', 'UNAUTHORIZED', 401);
    }
    return parseImportPayload({ source, fileName, buffer, contentText });
  }

  /**
   * Commits approved conversations and extracted knowledge entries into a single authorized context.
   * - Validates owner write permission via ContextAuthorizationService.
   * - Stores original conversations separately from extracted reusable entries.
   * - Never automatically promotes imported data into parent/global contexts.
   */
  async commitImport({
    ownerId,
    destinationContextId,
    source = 'generic-json',
    fileName = 'import.json',
    selectedConversations = [],
    selectedEntries = [],
  }) {
    const destContext = await this.authz.authorizeContextWrite({
      ownerId,
      contextId: destinationContextId,
    });

    const convs = Array.isArray(selectedConversations) ? selectedConversations : [];
    const entries = Array.isArray(selectedEntries) ? selectedEntries : [];

    if (convs.length === 0 && entries.length === 0) {
      throw new ImportValidationError(
        'Select at least one conversation or extracted entry to import.'
      );
    }

    const now = new Date().toISOString();
    const batchId = generateId('imp');

    const createdConversations = [];
    for (const c of convs) {
      const msgs = Array.isArray(c?.messages) ? c.messages : [];
      if (msgs.length === 0) continue;
      const convRecord = {
        id: generateId('iconv'),
        ownerId,
        importBatchId: batchId,
        contextId: destContext.id,
        contextPath: destContext.path,
        sourcePlatform: source,
        fileName,
        externalId: String(c.externalId || c.previewId || ''),
        title: String(c.title || 'Imported Conversation').trim(),
        createdAtSource: c.createdAtSource || null,
        messageCount: msgs.length,
        messages: msgs.map((m) => ({
          role: m.role === 'assistant' ? 'assistant' : 'user',
          content: String(m.content || ''),
          timestamp: m.timestamp || null,
        })),
        provenance: {
          createdBy: ownerId,
          sourceType: 'import',
          sourcePlatform: source,
          fileName,
          importBatchId: batchId,
        },
        createdAt: now,
      };
      await this.repo.createImportedConversation(convRecord);
      createdConversations.push(convRecord);
    }

    const createdEntries = [];
    for (const e of entries) {
      const title = String(e?.title || '').trim();
      const content = String(e?.content || '').trim();
      if (!title || !content) continue;

      const entryRecord = {
        id: generateId('ent'),
        ownerId,
        contextId: destContext.id,
        title,
        content,
        tags: Array.isArray(e.tags)
          ? e.tags.map((t) => String(t).trim()).filter(Boolean)
          : ['imported', source],
        sensitivity: ['standard', 'confidential', 'secret'].includes(e.sensitivity)
          ? e.sensitivity
          : 'standard',
        isDemoSeed: false,
        provenance: {
          createdBy: ownerId,
          sourceType: 'import',
          sourcePlatform: source,
          fileName,
          importBatchId: batchId,
          sourceContextId: destContext.id,
          sourceContextPath: destContext.path,
          importedAt: now,
        },
        createdAt: now,
        updatedAt: now,
      };
      await this.repo.createEntry(entryRecord);
      createdEntries.push(entryRecord);
    }

    const batch = {
      id: batchId,
      ownerId,
      sourcePlatform: source,
      fileName,
      destinationContextId: destContext.id,
      destinationContextPath: destContext.path,
      conversationCount: createdConversations.length,
      entryCount: createdEntries.length,
      createdAt: now,
    };
    await this.repo.createImportBatch(batch);

    await this.audit.log({
      ownerId,
      eventType: 'CONTEXT_IMPORTED',
      severity: 'info',
      actorId: ownerId,
      contextId: destContext.id,
      contextPath: destContext.path,
      allowed: true,
      reason: `Imported ${createdEntries.length} extracted entry(s) and ${createdConversations.length} original conversation(s) from "${fileName}" (${source}) into "${destContext.path}".`,
      metadata: {
        importBatchId: batchId,
        sourcePlatform: source,
        fileName,
        conversationCount: createdConversations.length,
        entryCount: createdEntries.length,
      },
    });

    return {
      batch,
      importedConversations: createdConversations,
      createdEntries,
    };
  }
}
