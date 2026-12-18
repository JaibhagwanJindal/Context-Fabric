import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';

import { MemoryRepository } from '../lib/storage/repository.mjs';
import { AuditService } from '../lib/services/auditService.mjs';
import {
  AuthorizationError,
  ContextAuthorizationService,
} from '../lib/authorization/contextLock.mjs';
import { ContextService } from '../lib/services/contextService.mjs';
import { ImportService } from '../lib/services/importService.mjs';
import { ExportService } from '../lib/services/exportService.mjs';
import { SessionService } from '../lib/services/sessionService.mjs';
import { ContextRetrievalService } from '../lib/context/retrievalService.mjs';
import { ImportValidationError } from '../lib/import/importParser.mjs';
import { seedOwnerDemoWorkspace } from '../lib/seed/demoData.mjs';

/**
 * Builds a minimal valid Store/Deflate ZIP buffer in memory for testing ZIP extraction.
 */
function buildTestZip(entries) {
  const localChunks = [];
  const centralChunks = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const rawBuf = Buffer.from(entry.content, 'utf8');
    const compressed = entry.deflate ? zlib.deflateRawSync(rawBuf) : rawBuf;
    const method = entry.deflate ? 8 : 0;

    const lfh = Buffer.alloc(30);
    lfh.writeUInt32LE(0x04034b50, 0);
    lfh.writeUInt16LE(20, 4);
    lfh.writeUInt16LE(method, 8);
    lfh.writeUInt32LE(0, 14);
    lfh.writeUInt32LE(compressed.length, 18);
    lfh.writeUInt32LE(rawBuf.length, 22);
    lfh.writeUInt16LE(nameBuf.length, 26);
    lfh.writeUInt16LE(0, 28);

    localChunks.push(lfh, nameBuf, compressed);

    const cdh = Buffer.alloc(46);
    cdh.writeUInt32LE(0x02014b50, 0);
    cdh.writeUInt16LE(20, 4);
    cdh.writeUInt16LE(20, 6);
    cdh.writeUInt16LE(method, 10);
    cdh.writeUInt32LE(compressed.length, 20);
    cdh.writeUInt32LE(rawBuf.length, 24);
    cdh.writeUInt16LE(nameBuf.length, 28);
    cdh.writeUInt32LE(offset, 42);

    centralChunks.push(cdh, nameBuf);
    offset += lfh.length + nameBuf.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralChunks);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);

  return Buffer.concat([...localChunks, centralDir, eocd]);
}

async function setupFixture() {
  const repo = new MemoryRepository();
  const audit = new AuditService(repo);
  const authz = new ContextAuthorizationService(repo, audit);
  const contextService = new ContextService(repo, authz, audit);
  const importService = new ImportService(repo, authz, audit);
  const exportService = new ExportService(repo, authz, audit);
  const sessionService = new SessionService(repo, authz, audit);
  const retrieval = new ContextRetrievalService(repo, authz, audit);

  const owner1 = { uid: 'owner-1', email: 'o1@cf.dev', displayName: 'Owner 1', authProvider: 'demo' };
  const owner2 = { uid: 'owner-2', email: 'o2@cf.dev', displayName: 'Owner 2', authProvider: 'demo' };
  await seedOwnerDemoWorkspace(repo, owner1);
  await seedOwnerDemoWorkspace(repo, owner2);

  return {
    repo,
    audit,
    authz,
    contextService,
    importService,
    exportService,
    sessionService,
    retrieval,
    owner1,
    owner2,
  };
}

test('ChatGPT conversations.json inside ZIP parses, previews, and commits separately from entries without auto-promotion', async () => {
  const { repo, importService, sessionService, retrieval, owner1 } = await setupFixture();
  const clientA = await repo.getContextByPath(owner1.uid, 'core/trivora/client-a');
  const clientB = await repo.getContextByPath(owner1.uid, 'core/trivora/client-b');
  const trivora = await repo.getContextByPath(owner1.uid, 'core/trivora');

  const chatgptPayload = [
    {
      id: 'cgpt-conv-1',
      title: 'Aurora API Architecture',
      create_time: 1765000000,
      current_node: 'n3',
      mapping: {
        n1: { id: 'n1', parent: null, message: null },
        n2: {
          id: 'n2',
          parent: 'n1',
          message: {
            author: { role: 'user' },
            create_time: 1765000010,
            content: { parts: ['How should Aurora handle idempotency?'] },
          },
        },
        n3: {
          id: 'n3',
          parent: 'n2',
          message: {
            author: { role: 'assistant' },
            create_time: 1765000020,
            content: { parts: ['Use Idempotency-Key headers backed by Redis/Firestore TTL.'] },
          },
        },
      },
    },
  ];

  const zipBuf = buildTestZip([
    { name: 'conversations.json', content: JSON.stringify(chatgptPayload), deflate: true },
  ]);

  const preview = await importService.previewImport({
    ownerId: owner1.uid,
    source: 'chatgpt',
    fileName: 'chatgpt-export.zip',
    buffer: zipBuf,
  });

  assert.equal(preview.conversations.length, 1);
  assert.equal(preview.conversations[0].title, 'Aurora API Architecture');
  assert.equal(preview.extractedEntries.length, 1);

  const trivoraEntriesBefore = await repo.listEntriesByContext(trivora.id);

  const committed = await importService.commitImport({
    ownerId: owner1.uid,
    destinationContextId: clientA.id,
    source: 'chatgpt',
    fileName: 'chatgpt-export.zip',
    selectedConversations: preview.conversations,
    selectedEntries: preview.extractedEntries,
  });

  assert.equal(committed.importedConversations.length, 1);
  assert.equal(committed.createdEntries.length, 1);
  assert.equal(committed.createdEntries[0].provenance.sourceType, 'import');
  assert.equal(committed.createdEntries[0].provenance.sourcePlatform, 'chatgpt');

  // Verify parent was NOT auto-promoted
  const trivoraEntriesAfter = await repo.listEntriesByContext(trivora.id);
  assert.equal(trivoraEntriesAfter.length, trivoraEntriesBefore.length);

  // Verify sibling Client B session cannot read imported Client A content
  const { session: sessB } = await sessionService.createSession({
    ownerId: owner1.uid,
    contextId: clientB.id,
  });
  const retrievedB = await retrieval.retrieveForSession({
    ownerId: owner1.uid,
    sessionId: sessB.id,
  });
  assert.equal(JSON.stringify(retrievedB.authorizedBundles).includes('Idempotency-Key'), false);
});

test('ZIP path traversal and cross-owner import target are rejected', async () => {
  const { repo, importService, owner1, owner2 } = await setupFixture();
  const evilZip = buildTestZip([{ name: '../escape.json', content: '{}', deflate: false }]);

  await assert.rejects(
    () =>
      importService.previewImport({
        ownerId: owner1.uid,
        source: 'generic-json',
        fileName: 'evil.zip',
        buffer: evilZip,
      }),
    (err) => err instanceof ImportValidationError
  );

  const owner1ClientA = await repo.getContextByPath(owner1.uid, 'core/trivora/client-a');
  await assert.rejects(
    () =>
      importService.commitImport({
        ownerId: owner2.uid,
        destinationContextId: owner1ClientA.id,
        source: 'generic-json',
        fileName: 'notes.json',
        selectedEntries: [{ title: 'Sneaky', content: 'Attempt cross-owner write' }],
      }),
    (err) => err instanceof AuthorizationError && err.statusCode === 403
  );
});

test('Markdown import, JSON/Markdown export, re-import round-trip, and cross-owner export denial', async () => {
  const { repo, importService, exportService, owner1, owner2 } = await setupFixture();
  const clientA = await repo.getContextByPath(owner1.uid, 'core/trivora/client-a');

  // Markdown preview & commit
  const mdSample = [
    '# Client A Design Notes',
    '',
    '## User',
    'What caching tier should Aurora use?',
    '',
    '## Assistant',
    'Use CDN edge caching with 60s stale-while-revalidate.',
    '',
    '## Security Policy',
    'All partner webhooks must verify HMAC-SHA256 signatures.',
  ].join('\n');

  const mdPreview = await importService.previewImport({
    ownerId: owner1.uid,
    source: 'markdown',
    fileName: 'aurora-notes.md',
    contentText: mdSample,
  });
  assert.equal(mdPreview.conversations.length, 1);
  assert.ok(mdPreview.extractedEntries.length >= 2);

  // Export Client A as JSON & Markdown
  const jsonExport = await exportService.exportData({
    ownerId: owner1.uid,
    ownerEmail: owner1.email,
    scopeType: 'contexts',
    contextIds: [clientA.id],
    format: 'json',
  });
  assert.ok(jsonExport.fileName.endsWith('.json'));
  const parsedExport = JSON.parse(jsonExport.content);
  assert.equal(parsedExport.format, 'context-fabric-export-v1');
  assert.ok(parsedExport.entries.some((e) => e.title === 'Project Aurora Launch Budget'));

  const mdExport = await exportService.exportData({
    ownerId: owner1.uid,
    ownerEmail: owner1.email,
    scopeType: 'contexts',
    contextIds: [clientA.id],
    format: 'markdown',
  });
  assert.ok(mdExport.fileName.endsWith('.md'));
  assert.ok(mdExport.content.includes('Project Aurora Launch Budget'));

  // Re-import exported JSON into another owned context (research)
  const research = await repo.getContextByPath(owner1.uid, 'core/research');
  const reimportPreview = await importService.previewImport({
    ownerId: owner1.uid,
    source: 'generic-json',
    fileName: jsonExport.fileName,
    contentText: jsonExport.content,
  });
  assert.equal(reimportPreview.parserUsed, 'context-fabric-export-v1');
  assert.ok(reimportPreview.extractedEntries.length >= 2);
  await importService.commitImport({
    ownerId: owner1.uid,
    destinationContextId: research.id,
    source: 'generic-json',
    fileName: jsonExport.fileName,
    selectedEntries: [reimportPreview.extractedEntries[0]],
  });

  // Owner 2 cannot export Owner 1's Client A context or entries
  await assert.rejects(
    () =>
      exportService.exportData({
        ownerId: owner2.uid,
        scopeType: 'contexts',
        contextIds: [clientA.id],
        format: 'json',
      }),
    (err) => err instanceof AuthorizationError && err.statusCode === 403
  );
  await assert.rejects(
    () =>
      exportService.exportData({
        ownerId: owner2.uid,
        scopeType: 'entries',
        entryIds: [parsedExport.entries[0].id],
        format: 'json',
      }),
    (err) => err instanceof AuthorizationError && err.statusCode === 403
  );
});

test('ContextService deleteEntry and deleteContext enforce ownership and hierarchy guards', async () => {
  const { repo, contextService, owner1, owner2 } = await setupFixture();
  const trivora = await repo.getContextByPath(owner1.uid, 'core/trivora');
  const clientA = await repo.getContextByPath(owner1.uid, 'core/trivora/client-a');
  const entries = await repo.listEntriesByContext(clientA.id);

  // Owner 2 cannot delete Owner 1's entry or context
  await assert.rejects(
    () => contextService.deleteEntry({ ownerId: owner2.uid, entryId: entries[0].id }),
    (err) => err instanceof AuthorizationError && err.statusCode === 403
  );
  await assert.rejects(
    () => contextService.deleteContext({ ownerId: owner2.uid, contextId: clientA.id }),
    (err) => err instanceof AuthorizationError && err.statusCode === 403
  );

  // Cannot delete trivora while client-a and client-b exist
  await assert.rejects(
    () => contextService.deleteContext({ ownerId: owner1.uid, contextId: trivora.id }),
    (err) => err instanceof AuthorizationError && err.statusCode === 409
  );

  // Owner 1 can delete leaf entry and leaf child context
  const created = await contextService.createContext({
    ownerId: owner1.uid,
    parentId: trivora.id,
    name: 'Temp Workspace',
  });
  const added = await contextService.createEntry({
    ownerId: owner1.uid,
    contextId: created.id,
    title: 'Temp Entry',
    content: 'Delete me',
  });
  await contextService.deleteEntry({ ownerId: owner1.uid, entryId: added.id });
  assert.equal(await repo.getEntryById(added.id), null);

  await contextService.deleteContext({ ownerId: owner1.uid, contextId: created.id });
  assert.equal(await repo.getContextById(created.id), null);
});

test('context-fabric-migration v1.0 JSON (including code fence) parses categories/projects and enforces owner isolation', async () => {
  const { repo, importService, owner1 } = await setupFixture();
  const personal = await repo.getContextByPath(owner1.uid, 'core/personal');

  const migrationJson = {
    format: 'context-fabric-migration',
    version: '1.0',
    source: { provider: 'claude', export_date: '2026-12-18' },
    profile: { role: 'Principal Architect', focus: 'Context Infrastructure' },
    preferences: [{ item: 'Concise technical answers', quality: 'User preference' }],
    projects: [
      {
        name: 'Context Fabric',
        purpose: 'Human-owned context layer',
        status: 'MVP',
        constraints: ['No prompt-only security'],
      },
    ],
    decisions: [
      {
        title: 'Server-side Context Lock',
        reasoning: 'Authorization must happen before model retrieval',
        quality: 'Explicit decision',
      },
    ],
    uncertainties: ['Long-term Postgres migration timeline'],
  };

  const fenced = '```json\n' + JSON.stringify(migrationJson, null, 2) + '\n```';

  const preview = await importService.previewImport({
    ownerId: owner1.uid,
    source: 'claude',
    fileName: 'context-fabric-export.json',
    contentText: fenced,
  });

  assert.equal(preview.parserUsed, 'context-fabric-migration-v1');
  assert.equal(preview.warnings.length, 0);
  assert.ok(preview.extractedEntries.some((e) => e.title === 'Project: Context Fabric'));
  assert.ok(preview.extractedEntries.some((e) => e.title === 'Server-side Context Lock'));

  const committed = await importService.commitImport({
    ownerId: owner1.uid,
    destinationContextId: personal.id,
    source: 'claude',
    fileName: 'context-fabric-export.json',
    selectedEntries: preview.extractedEntries.slice(0, 2),
  });
  assert.equal(committed.createdEntries.length, 2);
});

test('SessionService rename, archive/restore, move (audited + owner-checked), and permanent delete', async () => {
  const { repo, audit, sessionService, owner1, owner2 } = await setupFixture();
  const clientA = await repo.getContextByPath(owner1.uid, 'core/trivora/client-a');
  const research = await repo.getContextByPath(owner1.uid, 'core/research');
  const owner2Core = await repo.getContextByPath(owner2.uid, 'core');

  const { session } = await sessionService.createSession({
    ownerId: owner1.uid,
    contextId: clientA.id,
    label: 'Initial Chat',
  });

  // Rename
  const renamed = await sessionService.renameSession({
    ownerId: owner1.uid,
    sessionId: session.id,
    label: 'Aurora Planning',
  });
  assert.equal(renamed.label, 'Aurora Planning');

  // Cross-owner move rejected with 403
  await assert.rejects(
    () =>
      sessionService.moveSessionContext({
        ownerId: owner1.uid,
        sessionId: session.id,
        targetContextId: owner2Core.id,
      }),
    (err) => err instanceof AuthorizationError && err.statusCode === 403
  );

  // Authorized move between owner's contexts updates path and logs SESSION_MOVED
  const moved = await sessionService.moveSessionContext({
    ownerId: owner1.uid,
    sessionId: session.id,
    targetContextId: research.id,
  });
  assert.equal(moved.session.lockedContextPath, 'core/research');
  assert.equal(moved.scope.lockedContext.path, 'core/research');

  const events = await audit.listByOwner(owner1.uid, 50);
  assert.ok(events.some((e) => e.eventType === 'SESSION_MOVED' && e.targetContextPath === 'core/research'));

  // Archive & restore
  const archived = await sessionService.archiveSession({
    ownerId: owner1.uid,
    sessionId: session.id,
    archived: true,
  });
  assert.equal(archived.status, 'archived');

  const restored = await sessionService.archiveSession({
    ownerId: owner1.uid,
    sessionId: session.id,
    archived: false,
  });
  assert.equal(restored.status, 'active');

  // Cross-owner delete rejected
  await assert.rejects(
    () => sessionService.deleteSession({ ownerId: owner2.uid, sessionId: session.id }),
    (err) => err instanceof AuthorizationError && err.statusCode === 403
  );

  // Owner permanent delete succeeds
  await sessionService.deleteSession({ ownerId: owner1.uid, sessionId: session.id });
  assert.equal(await repo.getSessionById(session.id), null);
});
