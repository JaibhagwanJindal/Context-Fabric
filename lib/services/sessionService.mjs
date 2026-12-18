import { generateId } from '../storage/repository.mjs';
import {
  AuthorizationError,
  ContextAuthorizationService,
} from '../authorization/contextLock.mjs';
import { AuditService } from './auditService.mjs';

export class SessionService {
  constructor(repository, authService = null, auditService = null) {
    this.repo = repository;
    this.audit = auditService || new AuditService(repository);
    this.authz = authService || new ContextAuthorizationService(repository, this.audit);
  }

  async listSessions(ownerId) {
    return this.repo.listSessionsByOwner(ownerId);
  }

  async createSession({ ownerId, contextId, label = '' }) {
    const context = await this.authz.assertContextOwned(ownerId, contextId);

    const now = new Date().toISOString();
    const session = {
      id: generateId('sess'),
      ownerId,
      lockedContextId: context.id,
      lockedContextPath: context.path,
      label: String(label || `${context.name} Locked Session`).trim(),
      status: 'active',
      messages: [],
      createdAt: now,
      updatedAt: now,
      revokedAt: null,
    };

    await this.repo.createSession(session);

    await this.audit.log({
      ownerId,
      eventType: 'SESSION_CREATED',
      severity: 'info',
      actorId: ownerId,
      contextId: context.id,
      contextPath: context.path,
      sessionId: session.id,
      allowed: true,
      reason: `Created Context Lock session bound strictly to "${context.path}".`,
    });

    const scope = await this.authz.resolveSessionScope({ ownerId, session });
    return { session, scope: serializeScope(scope) };
  }

  async getSessionWithScope({ ownerId, sessionId }) {
    const session = await this.repo.getSessionById(sessionId);
    const scope = await this.authz.resolveSessionScope({ ownerId, session });
    return { session, scope: serializeScope(scope) };
  }

  async _assertSessionOwned(ownerId, sessionId) {
    const session = await this.repo.getSessionById(sessionId);
    if (!session) {
      throw new AuthorizationError('Session not found.', 'SESSION_NOT_FOUND', 404);
    }
    if (session.ownerId !== ownerId) {
      await this.audit.log({
        ownerId,
        eventType: 'CONTEXT_ACCESS_DENIED',
        severity: 'security',
        actorId: ownerId,
        sessionId: session.id,
        targetContextId: session.lockedContextId,
        allowed: false,
        reason: 'Cross-owner session mutation denied.',
      });
      throw new AuthorizationError(
        'Access denied: session belongs to another owner.',
        'CROSS_OWNER_DENIED',
        403
      );
    }
    return session;
  }

  async revokeSession({ ownerId, sessionId }) {
    const session = await this._assertSessionOwned(ownerId, sessionId);

    const updated = await this.repo.updateSession(sessionId, {
      status: 'revoked',
      revokedAt: new Date().toISOString(),
    });

    await this.audit.log({
      ownerId,
      eventType: 'SESSION_REVOKED',
      severity: 'info',
      actorId: ownerId,
      contextId: session.lockedContextId,
      contextPath: session.lockedContextPath,
      sessionId: session.id,
      allowed: true,
      reason: `Revoked Context Lock session for "${session.lockedContextPath}".`,
    });

    return updated;
  }

  async clearMessages({ ownerId, sessionId }) {
    await this._assertSessionOwned(ownerId, sessionId);
    return this.repo.updateSession(sessionId, { messages: [] });
  }

  async renameSession({ ownerId, sessionId, label }) {
    const session = await this._assertSessionOwned(ownerId, sessionId);
    const cleanLabel = String(label || '').trim();
    if (!cleanLabel) {
      throw new AuthorizationError('Conversation title is required.', 'VALIDATION_ERROR', 400);
    }
    const updated = await this.repo.updateSession(sessionId, { label: cleanLabel.slice(0, 120) });
    await this.audit.log({
      ownerId,
      eventType: 'SESSION_UPDATED',
      severity: 'info',
      actorId: ownerId,
      contextId: session.lockedContextId,
      contextPath: session.lockedContextPath,
      sessionId: session.id,
      allowed: true,
      reason: `Renamed conversation to "${cleanLabel.slice(0, 120)}".`,
    });
    return updated;
  }

  async archiveSession({ ownerId, sessionId, archived = true }) {
    const session = await this._assertSessionOwned(ownerId, sessionId);
    const nextStatus = archived ? 'archived' : 'active';
    const updated = await this.repo.updateSession(sessionId, {
      status: nextStatus,
      archivedAt: archived ? new Date().toISOString() : null,
    });
    await this.audit.log({
      ownerId,
      eventType: archived ? 'SESSION_ARCHIVED' : 'SESSION_RESTORED',
      severity: 'info',
      actorId: ownerId,
      contextId: session.lockedContextId,
      contextPath: session.lockedContextPath,
      sessionId: session.id,
      allowed: true,
      reason: `${archived ? 'Archived' : 'Restored'} conversation "${session.label}" (${session.lockedContextPath}).`,
    });
    return updated;
  }

  /**
   * Explicitly moves a conversation between owned contexts after verifying target ownership.
   * Logs SESSION_MOVED so boundary transitions are never silent.
   */
  async moveSessionContext({ ownerId, sessionId, targetContextId }) {
    const session = await this._assertSessionOwned(ownerId, sessionId);
    const targetContext = await this.authz.assertContextOwned(ownerId, targetContextId, {
      sessionId: session.id,
    });

    if (session.lockedContextId === targetContext.id) {
      const scope = await this.authz.resolveSessionScope({ ownerId, session });
      return { session, scope: serializeScope(scope) };
    }

    const previousPath = session.lockedContextPath;
    const updated = await this.repo.updateSession(session.id, {
      lockedContextId: targetContext.id,
      lockedContextPath: targetContext.path,
    });

    await this.audit.log({
      ownerId,
      eventType: 'SESSION_MOVED',
      severity: 'info',
      actorId: ownerId,
      contextId: session.lockedContextId,
      contextPath: previousPath,
      targetContextId: targetContext.id,
      targetContextPath: targetContext.path,
      sessionId: session.id,
      allowed: true,
      reason: `Explicitly moved conversation "${session.label}" from "${previousPath}" to "${targetContext.path}".`,
    });

    const scope =
      updated.status === 'active'
        ? await this.authz.resolveSessionScope({ ownerId, session: updated })
        : null;
    return { session: updated, scope: scope ? serializeScope(scope) : null };
  }

  async deleteSession({ ownerId, sessionId }) {
    const session = await this._assertSessionOwned(ownerId, sessionId);
    await this.repo.deleteSession(sessionId);
    await this.audit.log({
      ownerId,
      eventType: 'SESSION_DELETED',
      severity: 'info',
      actorId: ownerId,
      contextId: session.lockedContextId,
      contextPath: session.lockedContextPath,
      sessionId: session.id,
      allowed: true,
      reason: `Deleted conversation "${session.label}" from "${session.lockedContextPath}".`,
    });
    return { deleted: true, sessionId };
  }
}

export function serializeScope(scope) {
  return {
    lockedContext: {
      id: scope.lockedContext.id,
      name: scope.lockedContext.name,
      path: scope.lockedContext.path,
      privacy: scope.lockedContext.privacy,
      inheritParent: scope.lockedContext.inheritParent,
    },
    permittedContexts: scope.permitted.map((p) => ({
      id: p.context.id,
      name: p.context.name,
      path: p.context.path,
      privacy: p.context.privacy,
      accessType: p.accessType,
      depth: p.depth,
    })),
    restrictedContexts: scope.restricted.map((r) => ({
      id: r.id,
      name: r.name,
      path: r.path,
      privacy: r.privacy,
      relationship: r.relationship,
      reason: r.reason,
    })),
    inheritanceBlocked: scope.inheritanceBlocked,
  };
}
