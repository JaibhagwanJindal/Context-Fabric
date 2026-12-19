import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { getStorageMode } from '../config/env.mjs';
import { getAdminDb } from '../firebase/admin.mjs';

const COLLECTIONS = [
  'users',
  'contexts',
  'contextEntries',
  'sessions',
  'promotionRequests',
  'auditEvents',
  'importBatches',
  'importedConversations',
];

export function generateId(prefix = 'id') {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

function sortDescByCreatedAt(items) {
  return [...items].sort((a, b) =>
    String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
  );
}

function sortAscByPath(items) {
  return [...items].sort((a, b) =>
    String(a.path || '').localeCompare(String(b.path || ''))
  );
}

/**
 * Pure in-memory repository (used for automated tests and as base for FileDemoRepository).
 */
export class MemoryRepository {
  constructor(initialData = null) {
    this.mode = 'demo';
    this.collections = {};
    for (const name of COLLECTIONS) {
      this.collections[name] = new Map();
    }
    if (initialData) {
      for (const name of COLLECTIONS) {
        const rows = initialData[name] || [];
        for (const row of rows) {
          this.collections[name].set(row.id, structuredClone(row));
        }
      }
    }
  }

  _persist() {}

  async getUser(userId) {
    const row = this.collections.users.get(userId);
    return row ? structuredClone(row) : null;
  }

  async upsertUser(user) {
    const now = new Date().toISOString();
    const existing = this.collections.users.get(user.id);
    const record = {
      ...existing,
      ...user,
      createdAt: existing?.createdAt || user.createdAt || now,
      updatedAt: now,
    };
    this.collections.users.set(record.id, structuredClone(record));
    this._persist();
    return structuredClone(record);
  }

  async listContextsByOwner(ownerId) {
    const list = [];
    for (const ctx of this.collections.contexts.values()) {
      if (ctx.ownerId === ownerId) list.push(structuredClone(ctx));
    }
    return sortAscByPath(list);
  }

  async getContextById(contextId) {
    const row = this.collections.contexts.get(contextId);
    return row ? structuredClone(row) : null;
  }

  async getContextByPath(ownerId, targetPath) {
    for (const ctx of this.collections.contexts.values()) {
      if (ctx.ownerId === ownerId && ctx.path === targetPath) {
        return structuredClone(ctx);
      }
    }
    return null;
  }

  async createContext(context) {
    const record = structuredClone(context);
    this.collections.contexts.set(record.id, record);
    this._persist();
    return structuredClone(record);
  }

  async updateContext(contextId, patch) {
    const existing = this.collections.contexts.get(contextId);
    if (!existing) return null;
    const updated = {
      ...existing,
      ...structuredClone(patch),
      updatedAt: new Date().toISOString(),
    };
    this.collections.contexts.set(contextId, updated);
    this._persist();
    return structuredClone(updated);
  }

  async deleteContext(contextId) {
    const existed = this.collections.contexts.delete(contextId);
    if (existed) this._persist();
    return existed;
  }

  async listEntriesByContext(contextId) {
    const list = [];
    for (const entry of this.collections.contextEntries.values()) {
      if (entry.contextId === contextId) list.push(structuredClone(entry));
    }
    return sortDescByCreatedAt(list);
  }

  async listEntriesByOwner(ownerId) {
    const list = [];
    for (const entry of this.collections.contextEntries.values()) {
      if (entry.ownerId === ownerId) list.push(structuredClone(entry));
    }
    return sortDescByCreatedAt(list);
  }

  async getEntryById(entryId) {
    const row = this.collections.contextEntries.get(entryId);
    return row ? structuredClone(row) : null;
  }

  async createEntry(entry) {
    const record = structuredClone(entry);
    this.collections.contextEntries.set(record.id, record);
    this._persist();
    return structuredClone(record);
  }

  async updateEntry(entryId, patch) {
    const existing = this.collections.contextEntries.get(entryId);
    if (!existing) return null;
    const updated = {
      ...existing,
      ...structuredClone(patch),
      updatedAt: new Date().toISOString(),
    };
    this.collections.contextEntries.set(entryId, updated);
    this._persist();
    return structuredClone(updated);
  }

  async deleteEntry(entryId) {
    const existed = this.collections.contextEntries.delete(entryId);
    if (existed) this._persist();
    return existed;
  }

  async listSessionsByOwner(ownerId) {
    const list = [];
    for (const session of this.collections.sessions.values()) {
      if (session.ownerId === ownerId) list.push(structuredClone(session));
    }
    return sortDescByCreatedAt(list);
  }

  async getSessionById(sessionId) {
    const row = this.collections.sessions.get(sessionId);
    return row ? structuredClone(row) : null;
  }

  async createSession(session) {
    const record = structuredClone(session);
    this.collections.sessions.set(record.id, record);
    this._persist();
    return structuredClone(record);
  }

  async updateSession(sessionId, patch) {
    const existing = this.collections.sessions.get(sessionId);
    if (!existing) return null;
    const updated = {
      ...existing,
      ...structuredClone(patch),
      updatedAt: new Date().toISOString(),
    };
    this.collections.sessions.set(sessionId, updated);
    this._persist();
    return structuredClone(updated);
  }

  async deleteSession(sessionId) {
    const existed = this.collections.sessions.delete(sessionId);
    if (existed) this._persist();
    return existed;
  }

  async listPromotionRequestsByOwner(ownerId) {
    const list = [];
    for (const req of this.collections.promotionRequests.values()) {
      if (req.ownerId === ownerId) list.push(structuredClone(req));
    }
    return sortDescByCreatedAt(list);
  }

  async getPromotionRequestById(requestId) {
    const row = this.collections.promotionRequests.get(requestId);
    return row ? structuredClone(row) : null;
  }

  async createPromotionRequest(req) {
    const record = structuredClone(req);
    this.collections.promotionRequests.set(record.id, record);
    this._persist();
    return structuredClone(record);
  }

  async updatePromotionRequest(requestId, patch) {
    const existing = this.collections.promotionRequests.get(requestId);
    if (!existing) return null;
    const updated = {
      ...existing,
      ...structuredClone(patch),
    };
    this.collections.promotionRequests.set(requestId, updated);
    this._persist();
    return structuredClone(updated);
  }

  async listAuditEventsByOwner(ownerId, limit = 100) {
    const list = [];
    for (const evt of this.collections.auditEvents.values()) {
      if (evt.ownerId === ownerId) list.push(structuredClone(evt));
    }
    return sortDescByCreatedAt(list).slice(0, limit);
  }

  async createAuditEvent(event) {
    const record = structuredClone(event);
    this.collections.auditEvents.set(record.id, record);
    this._persist();
    return structuredClone(record);
  }

  async listImportBatchesByOwner(ownerId, limit = 50) {
    const list = [];
    for (const batch of this.collections.importBatches.values()) {
      if (batch.ownerId === ownerId) list.push(structuredClone(batch));
    }
    return sortDescByCreatedAt(list).slice(0, limit);
  }

  async createImportBatch(batch) {
    const record = structuredClone(batch);
    this.collections.importBatches.set(record.id, record);
    this._persist();
    return structuredClone(record);
  }

  async listImportedConversationsByOwner(ownerId, limit = 100) {
    const list = [];
    for (const conv of this.collections.importedConversations.values()) {
      if (conv.ownerId === ownerId) list.push(structuredClone(conv));
    }
    return sortDescByCreatedAt(list).slice(0, limit);
  }

  async listImportedConversationsByContext(contextId) {
    const list = [];
    for (const conv of this.collections.importedConversations.values()) {
      if (conv.contextId === contextId) list.push(structuredClone(conv));
    }
    return sortDescByCreatedAt(list);
  }

  async createImportedConversation(conv) {
    const record = structuredClone(conv);
    this.collections.importedConversations.set(record.id, record);
    this._persist();
    return structuredClone(record);
  }

  async deleteOwnerData(ownerId) {
    if (!ownerId) return;
    this.collections.users.delete(ownerId);
    for (const name of COLLECTIONS) {
      if (name === 'users') continue;
      for (const [id, row] of this.collections[name].entries()) {
        if (row?.ownerId === ownerId) {
          this.collections[name].delete(id);
        }
      }
    }
    this._persist();
  }
}

/**
 * Local JSON-backed Demo Mode repository.
 * Explicitly labelled as demo mode; never substitutes for Firestore in production.
 */
export class FileDemoRepository extends MemoryRepository {
  constructor(filePath) {
    super();
    this.filePath = filePath;
    this._load();
  }

  _load() {
    try {
      if (!fs.existsSync(this.filePath)) return;
      const raw = fs.readFileSync(this.filePath, 'utf8');
      if (!raw.trim()) return;
      const parsed = JSON.parse(raw);
      for (const name of COLLECTIONS) {
        const rows = parsed[name] || [];
        this.collections[name].clear();
        for (const row of rows) {
          if (row && row.id) {
            this.collections[name].set(row.id, row);
          }
        }
      }
    } catch (err) {
      console.warn('Warning: failed to load local demo store:', err.message);
    }
  }

  _persist() {
    try {
      const dir = path.dirname(this.filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const dump = {};
      for (const name of COLLECTIONS) {
        dump[name] = Array.from(this.collections[name].values());
      }
      const serialized = JSON.stringify(dump, null, 2);
      const tmpPath = `${this.filePath}.tmp`;
      fs.writeFileSync(tmpPath, serialized, 'utf8');
      try {
        fs.renameSync(tmpPath, this.filePath);
      } catch (renameErr) {
        if (['EPERM', 'EBUSY', 'EACCES'].includes(renameErr?.code)) {
          fs.writeFileSync(this.filePath, serialized, 'utf8');
          fs.rmSync(tmpPath, { force: true });
        } else {
          throw renameErr;
        }
      }
    } catch (err) {
      console.warn('Warning: failed to persist local demo store:', err.message);
    }
  }

  async resetAll() {
    for (const name of COLLECTIONS) {
      this.collections[name].clear();
    }
    this._persist();
  }
}

/**
 * Production Google Cloud Firestore repository using Firebase Admin SDK.
 * Supports an optional collectionPrefix (e.g. 'demo_') to physically isolate
 * public passwordless Demo Mode sandboxes from real Firebase owner collections.
 */
export class FirestoreRepository {
  constructor({ collectionPrefix = '' } = {}) {
    this.collectionPrefix = collectionPrefix;
    this.mode = collectionPrefix ? 'demo-firestore' : 'firestore';
    this.db = getAdminDb();
  }

  _col(name) {
    return this.db.collection(`${this.collectionPrefix}${name}`);
  }

  async getUser(userId) {
    const snap = await this._col('users').doc(userId).get();
    return snap.exists ? { id: snap.id, ...snap.data() } : null;
  }

  async upsertUser(user) {
    const now = new Date().toISOString();
    const ref = this._col('users').doc(user.id);
    const existing = await ref.get();
    const record = {
      ...(existing.exists ? existing.data() : {}),
      ...user,
      createdAt: existing.exists
        ? existing.data().createdAt
        : user.createdAt || now,
      updatedAt: now,
    };
    await ref.set(record, { merge: true });
    return { id: user.id, ...record };
  }

  async listContextsByOwner(ownerId) {
    const snap = await this._col('contexts')
      .where('ownerId', '==', ownerId)
      .get();
    const rows = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    return sortAscByPath(rows);
  }

  async getContextById(contextId) {
    const snap = await this._col('contexts').doc(contextId).get();
    return snap.exists ? { id: snap.id, ...snap.data() } : null;
  }

  async getContextByPath(ownerId, targetPath) {
    const snap = await this._col('contexts')
      .where('ownerId', '==', ownerId)
      .where('path', '==', targetPath)
      .limit(1)
      .get();
    if (snap.empty) return null;
    const doc = snap.docs[0];
    return { id: doc.id, ...doc.data() };
  }

  async createContext(context) {
    await this._col('contexts').doc(context.id).set(context);
    return context;
  }

  async updateContext(contextId, patch) {
    const ref = this._col('contexts').doc(contextId);
    const existing = await ref.get();
    if (!existing.exists) return null;
    const updated = {
      ...existing.data(),
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    await ref.set(updated, { merge: true });
    return { id: contextId, ...updated };
  }

  async deleteContext(contextId) {
    const ref = this._col('contexts').doc(contextId);
    const existing = await ref.get();
    if (!existing.exists) return false;
    await ref.delete();
    return true;
  }

  async listEntriesByContext(contextId) {
    const snap = await this._col('contextEntries')
      .where('contextId', '==', contextId)
      .get();
    return sortDescByCreatedAt(
      snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }))
    );
  }

  async listEntriesByOwner(ownerId) {
    const snap = await this._col('contextEntries')
      .where('ownerId', '==', ownerId)
      .get();
    return sortDescByCreatedAt(
      snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }))
    );
  }

  async getEntryById(entryId) {
    const snap = await this._col('contextEntries').doc(entryId).get();
    return snap.exists ? { id: snap.id, ...snap.data() } : null;
  }

  async createEntry(entry) {
    await this._col('contextEntries').doc(entry.id).set(entry);
    return entry;
  }

  async updateEntry(entryId, patch) {
    const ref = this._col('contextEntries').doc(entryId);
    const existing = await ref.get();
    if (!existing.exists) return null;
    const updated = {
      ...existing.data(),
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    await ref.set(updated, { merge: true });
    return { id: entryId, ...updated };
  }

  async deleteEntry(entryId) {
    const ref = this._col('contextEntries').doc(entryId);
    const existing = await ref.get();
    if (!existing.exists) return false;
    await ref.delete();
    return true;
  }

  async listSessionsByOwner(ownerId) {
    const snap = await this._col('sessions')
      .where('ownerId', '==', ownerId)
      .get();
    return sortDescByCreatedAt(
      snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }))
    );
  }

  async getSessionById(sessionId) {
    const snap = await this._col('sessions').doc(sessionId).get();
    return snap.exists ? { id: snap.id, ...snap.data() } : null;
  }

  async createSession(session) {
    await this._col('sessions').doc(session.id).set(session);
    return session;
  }

  async updateSession(sessionId, patch) {
    const ref = this._col('sessions').doc(sessionId);
    const existing = await ref.get();
    if (!existing.exists) return null;
    const updated = {
      ...existing.data(),
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    await ref.set(updated, { merge: true });
    return { id: sessionId, ...updated };
  }

  async deleteSession(sessionId) {
    const ref = this._col('sessions').doc(sessionId);
    const existing = await ref.get();
    if (!existing.exists) return false;
    await ref.delete();
    return true;
  }

  async listPromotionRequestsByOwner(ownerId) {
    const snap = await this._col('promotionRequests')
      .where('ownerId', '==', ownerId)
      .get();
    return sortDescByCreatedAt(
      snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }))
    );
  }

  async getPromotionRequestById(requestId) {
    const snap = await this._col('promotionRequests').doc(requestId).get();
    return snap.exists ? { id: snap.id, ...snap.data() } : null;
  }

  async createPromotionRequest(req) {
    await this._col('promotionRequests').doc(req.id).set(req);
    return req;
  }

  async updatePromotionRequest(requestId, patch) {
    const ref = this._col('promotionRequests').doc(requestId);
    const existing = await ref.get();
    if (!existing.exists) return null;
    const updated = {
      ...existing.data(),
      ...patch,
    };
    await ref.set(updated, { merge: true });
    return { id: requestId, ...updated };
  }

  async listAuditEventsByOwner(ownerId, limit = 100) {
    const snap = await this._col('auditEvents')
      .where('ownerId', '==', ownerId)
      .get();
    return sortDescByCreatedAt(
      snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }))
    ).slice(0, limit);
  }

  async createAuditEvent(event) {
    await this._col('auditEvents').doc(event.id).set(event);
    return event;
  }

  async listImportBatchesByOwner(ownerId, limit = 50) {
    const snap = await this._col('importBatches')
      .where('ownerId', '==', ownerId)
      .get();
    return sortDescByCreatedAt(
      snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }))
    ).slice(0, limit);
  }

  async createImportBatch(batch) {
    await this._col('importBatches').doc(batch.id).set(batch);
    return batch;
  }

  async listImportedConversationsByOwner(ownerId, limit = 100) {
    const snap = await this._col('importedConversations')
      .where('ownerId', '==', ownerId)
      .get();
    return sortDescByCreatedAt(
      snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }))
    ).slice(0, limit);
  }

  async listImportedConversationsByContext(contextId) {
    const snap = await this._col('importedConversations')
      .where('contextId', '==', contextId)
      .get();
    return sortDescByCreatedAt(
      snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }))
    );
  }

  async createImportedConversation(conv) {
    await this._col('importedConversations').doc(conv.id).set(conv);
    return conv;
  }

  async deleteOwnerData(ownerId) {
    if (!ownerId) return;
    await this._col('users').doc(ownerId).delete().catch(() => {});
    for (const name of COLLECTIONS) {
      if (name === 'users') continue;
      const snap = await this._col(name).where('ownerId', '==', ownerId).get();
      if (snap.empty) continue;
      const batch = this.db.batch();
      snap.docs.forEach((doc) => batch.delete(doc.ref));
      await batch.commit();
    }
  }
}

let cachedFirestoreRepo = null;
let cachedDemoFirestoreRepo = null;
let cachedDemoRepo = null;

/**
 * Returns the storage repository for the active authenticated owner.
 * - Real Firebase owners in production always use production Firestore collections.
 * - Demo sessions in production are physically isolated into `demo_*` Firestore collections
 *   so demo users can never read, write, or reference real user data.
 * - Local sandbox mode (storageMode === 'demo') uses `.demo-data/store.json`.
 */
export function getRepository(owner = null) {
  const mode = getStorageMode();
  if (mode === 'firestore') {
    const isDemoOwner = Boolean(owner?.isDemo || owner?.authProvider === 'demo');
    if (isDemoOwner) {
      if (!cachedDemoFirestoreRepo) {
        cachedDemoFirestoreRepo = new FirestoreRepository({ collectionPrefix: 'demo_' });
      }
      return cachedDemoFirestoreRepo;
    }
    if (!cachedFirestoreRepo) {
      cachedFirestoreRepo = new FirestoreRepository({ collectionPrefix: '' });
    }
    return cachedFirestoreRepo;
  }

  const demoStorePath = path.join(process.cwd(), '.demo-data', 'store.json');
  if (!cachedDemoRepo) {
    cachedDemoRepo = new FileDemoRepository(demoStorePath);
  } else {
    // Reload in case another route worker wrote to disk
    cachedDemoRepo._load();
  }
  return cachedDemoRepo;
}
