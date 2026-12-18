import { generateId } from '../storage/repository.mjs';
import { emitStructuredLog } from '../logging/auditLogger.mjs';

export class AuditService {
  constructor(repository) {
    this.repo = repository;
  }

  async log({
    ownerId,
    eventType,
    severity = 'info',
    actorId,
    contextId = null,
    contextPath = null,
    sessionId = null,
    targetContextId = null,
    targetContextPath = null,
    allowed = true,
    reason = '',
    metadata = {},
  }) {
    const event = {
      id: generateId('evt'),
      ownerId,
      eventType,
      severity,
      actorId: actorId || ownerId,
      contextId,
      contextPath,
      sessionId,
      targetContextId,
      targetContextPath,
      allowed,
      reason,
      metadata,
      createdAt: new Date().toISOString(),
    };

    await this.repo.createAuditEvent(event);

    emitStructuredLog(severity, `${eventType}: ${reason || 'event recorded'}`, {
      ownerId,
      eventType,
      contextId,
      contextPath,
      sessionId,
      targetContextId,
      targetContextPath,
      allowed,
    });

    return event;
  }

  async listByOwner(ownerId, limit = 100) {
    return this.repo.listAuditEventsByOwner(ownerId, limit);
  }
}
