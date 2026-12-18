import { ContextAuthorizationService } from '../authorization/contextLock.mjs';
import { AuditService } from '../services/auditService.mjs';

/**
 * Authorized Context Retrieval Service.
 * Only retrieves contextEntries for contexts explicitly permitted by ContextAuthorizationService.
 */
export class ContextRetrievalService {
  constructor(repository, authService = null, auditService = null) {
    this.repo = repository;
    this.audit = auditService || new AuditService(repository);
    this.authz = authService || new ContextAuthorizationService(repository, this.audit);
  }

  /**
   * Retrieves entries ONLY for contexts authorized within the session's Context Lock scope.
   */
  async retrieveForSession({
    ownerId,
    sessionId,
    requestedContextIds = [],
    promptText = '',
  }) {
    const session = await this.repo.getSessionById(sessionId);
    const scope = await this.authz.resolveSessionScope({
      ownerId,
      session,
      requestedContextIds,
    });

    const deniedAttempts = await this.authz.detectAndLogCrossContextProbes({
      ownerId,
      session,
      scope,
      promptText,
    });

    const authorizedBundles = [];
    let totalEntries = 0;

    // Strictly iterate ONLY over scope.permitted (never touching restricted contexts' entries)
    for (const item of scope.permitted) {
      const entries = await this.repo.listEntriesByContext(item.context.id);
      totalEntries += entries.length;
      authorizedBundles.push({
        contextId: item.context.id,
        contextPath: item.context.path,
        contextName: item.context.name,
        accessType: item.accessType,
        privacy: item.context.privacy,
        entries: entries.map((e) => ({
          id: e.id,
          title: e.title,
          content: e.content,
          tags: e.tags || [],
          sensitivity: e.sensitivity || 'standard',
          provenance: e.provenance || null,
          updatedAt: e.updatedAt,
        })),
      });
    }

    await this.audit.log({
      ownerId,
      eventType: 'CONTEXT_RETRIEVED',
      severity: 'info',
      actorId: ownerId,
      contextId: scope.lockedContext.id,
      contextPath: scope.lockedContext.path,
      sessionId: session.id,
      allowed: true,
      reason: `Authorized retrieval loaded ${totalEntries} entries from ${authorizedBundles.length} permitted context(s).`,
      metadata: {
        permittedPaths: authorizedBundles.map((b) => b.contextPath),
        entryCount: totalEntries,
      },
    });

    return {
      session,
      scope,
      authorizedBundles,
      deniedAttempts,
    };
  }
}
