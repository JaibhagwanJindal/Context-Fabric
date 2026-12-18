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

  async revokeSession({ ownerId, sessionId }) {
    const session = await this.repo.getSessionById(sessionId);
    if (!session) {
      throw new AuthorizationError('Session not found.', 'SESSION_NOT_FOUND', 404);
    }
    if (session.ownerId !== ownerId) {
      throw new AuthorizationError(
        'Access denied: session belongs to another owner.',
        'CROSS_OWNER_DENIED',
        403
      );
    }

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
    const session = await this.repo.getSessionById(sessionId);
    if (!session) {
      throw new AuthorizationError('Session not found.', 'SESSION_NOT_FOUND', 404);
    }
    if (session.ownerId !== ownerId) {
      throw new AuthorizationError('Access denied.', 'CROSS_OWNER_DENIED', 403);
    }
    return this.repo.updateSession(sessionId, { messages: [] });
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
