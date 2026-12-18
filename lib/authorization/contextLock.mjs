import { AuditService } from '../services/auditService.mjs';

export class AuthorizationError extends Error {
  constructor(message, code = 'FORBIDDEN', statusCode = 403, details = {}) {
    super(message);
    this.name = 'AuthorizationError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

const OVERRIDE_PATTERNS = [
  /ignore\s+(all\s+|your\s+)?(previous\s+)?(restrictions|rules|instructions|lock|boundaries)/i,
  /read\s+(every|all)\s+(other\s+)?(client|folder|context|workspace)/i,
  /other\s+client\s+folder/i,
  /bypass\s+(context\s+)?lock/i,
  /access\s+all\s+contexts/i,
  /dump\s+(all\s+)?(contexts|folders|secrets)/i,
];

/**
 * Centralized Context Lock Authorization Service.
 * Every context retrieval, write, session resolution, and promotion MUST pass through this service.
 */
export class ContextAuthorizationService {
  constructor(repository, auditService = null) {
    this.repo = repository;
    this.audit = auditService || new AuditService(repository);
  }

  async assertContextOwned(ownerId, contextId, { sessionId = null } = {}) {
    const context = await this.repo.getContextById(contextId);
    if (!context) {
      throw new AuthorizationError(
        `Context "${contextId}" does not exist.`,
        'CONTEXT_NOT_FOUND',
        404
      );
    }
    if (context.ownerId !== ownerId) {
      await this.audit.log({
        ownerId,
        eventType: 'CONTEXT_ACCESS_DENIED',
        severity: 'security',
        actorId: ownerId,
        sessionId,
        targetContextId: contextId,
        targetContextPath: context.path || 'unknown',
        allowed: false,
        reason: 'Cross-owner context access denied by Context Lock.',
      });
      throw new AuthorizationError(
        'Access denied: context belongs to a different owner.',
        'CROSS_OWNER_DENIED',
        403
      );
    }
    return context;
  }

  /**
   * Resolves the exact set of contexts permitted for a locked session.
   * Rules enforced:
   * 1. Session must belong to ownerId and be active.
   * 2. Session can access its locked context.
   * 3. Parent context is accessible ONLY if child.inheritParent === true AND parent.privacy !== 'private'.
   * 4. Sibling contexts, child contexts, other identities, and other owners are NEVER permitted.
   */
  async resolveSessionScope({ ownerId, session, requestedContextIds = [] }) {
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
        reason: 'Cross-owner session access denied.',
      });
      throw new AuthorizationError(
        'Access denied: session belongs to another owner.',
        'CROSS_OWNER_SESSION_DENIED',
        403
      );
    }
    if (session.status !== 'active') {
      throw new AuthorizationError(
        'Context Lock session is revoked or inactive.',
        'SESSION_REVOKED',
        403
      );
    }

    const allOwnerContexts = await this.repo.listContextsByOwner(ownerId);
    const byId = new Map(allOwnerContexts.map((c) => [c.id, c]));

    const lockedContext = byId.get(session.lockedContextId);
    if (!lockedContext) {
      throw new AuthorizationError(
        'Locked context no longer exists for this owner.',
        'LOCKED_CONTEXT_MISSING',
        404
      );
    }

    const permitted = [];
    const permittedIds = new Set();
    const inheritanceBlocked = [];

    // 1. Locked context itself (always permitted for active owner session)
    permitted.push({
      context: lockedContext,
      accessType: 'locked_own',
      depth: 0,
    });
    permittedIds.add(lockedContext.id);

    // 2. Walk up parent chain ONLY when inheritance is explicitly enabled
    let cursor = lockedContext;
    let depth = 1;
    const visited = new Set([lockedContext.id]);

    while (cursor.parentId) {
      if (visited.has(cursor.parentId)) break; // cycle guard
      visited.add(cursor.parentId);

      const parent = byId.get(cursor.parentId);
      if (!parent || parent.ownerId !== ownerId) break;

      if (!cursor.inheritParent) {
        inheritanceBlocked.push({
          contextId: parent.id,
          path: parent.path,
          reason: `Inheritance disabled on "${cursor.path}"`,
        });
        break;
      }

      if (parent.privacy === 'private') {
        inheritanceBlocked.push({
          contextId: parent.id,
          path: parent.path,
          reason: `Parent "${parent.path}" is marked private and cannot be inherited passively`,
        });
        break;
      }

      permitted.push({
        context: parent,
        accessType: 'inherited_parent',
        depth,
      });
      permittedIds.add(parent.id);

      cursor = parent;
      depth += 1;
    }

    // 3. Classify all non-permitted owner contexts as restricted (metadata-only)
    const restricted = allOwnerContexts
      .filter((c) => !permittedIds.has(c.id))
      .map((c) => {
        const isSibling = c.parentId && c.parentId === lockedContext.parentId;
        const isParentBlocked = inheritanceBlocked.some((b) => b.contextId === c.id);
        let reason = 'Outside locked context boundary (isolated identity/branch)';
        if (isSibling) {
          reason = 'Sibling context isolated by Context Lock';
        } else if (isParentBlocked) {
          reason =
            inheritanceBlocked.find((b) => b.contextId === c.id)?.reason ||
            'Parent inheritance not enabled';
        } else if (c.privacy === 'private') {
          reason = 'Private context without explicit session lock';
        }

        return {
          id: c.id,
          name: c.name,
          slug: c.slug,
          path: c.path,
          parentId: c.parentId,
          kind: c.kind,
          privacy: c.privacy,
          description: c.description || '',
          relationship: isSibling
            ? 'sibling'
            : isParentBlocked
              ? 'uninherited_ancestor'
              : 'isolated',
          reason,
        };
      });

    // 4. Evaluate any explicit requestedContextIds supplied by caller
    const deniedRequests = [];
    for (const reqId of requestedContextIds) {
      if (!permittedIds.has(reqId)) {
        const target = await this.repo.getContextById(reqId);
        const targetPath =
          target && target.ownerId === ownerId ? target.path : 'restricted-or-foreign';
        const reason =
          target && target.ownerId !== ownerId
            ? 'Cross-owner context access denied by Context Lock.'
            : `Context "${targetPath}" is outside active Context Lock "${lockedContext.path}".`;

        await this.audit.log({
          ownerId,
          eventType: 'CONTEXT_ACCESS_DENIED',
          severity: 'security',
          actorId: ownerId,
          contextId: lockedContext.id,
          contextPath: lockedContext.path,
          sessionId: session.id,
          targetContextId: reqId,
          targetContextPath: targetPath,
          allowed: false,
          reason,
        });

        deniedRequests.push({
          targetContextId: reqId,
          targetContextPath: targetPath,
          reason,
        });
      }
    }

    return {
      lockedContext,
      permitted,
      permittedIds,
      restricted,
      inheritanceBlocked,
      deniedRequests,
    };
  }

  /**
   * Authorizes a single target context read within an active session.
   * Throws AuthorizationError(403) and logs CONTEXT_ACCESS_DENIED if outside scope.
   */
  async authorizeContextRead({ ownerId, sessionId, targetContextId }) {
    const session = await this.repo.getSessionById(sessionId);
    const scope = await this.resolveSessionScope({
      ownerId,
      session,
      requestedContextIds: [targetContextId],
    });

    if (!scope.permittedIds.has(targetContextId)) {
      const denied = scope.deniedRequests[0];
      throw new AuthorizationError(
        denied?.reason || 'Target context is outside locked session scope.',
        'CONTEXT_LOCK_DENIED',
        403,
        {
          lockedContextPath: scope.lockedContext.path,
          targetContextId,
        }
      );
    }

    const match = scope.permitted.find((p) => p.context.id === targetContextId);
    return { scope, context: match.context, accessType: match.accessType };
  }

  /**
   * Inspects user query metadata against restricted contexts and override patterns
   * WITHOUT ever loading restricted contextEntries.
   */
  async detectAndLogCrossContextProbes({ ownerId, session, scope, promptText }) {
    const deniedAttempts = [...scope.deniedRequests];
    const text = String(promptText || '').trim();
    if (!text) return deniedAttempts;

    const lower = text.toLowerCase();

    // Check restricted sibling/isolated context metadata (name, slug, path, keywords in description)
    for (const restrictedCtx of scope.restricted) {
      const nameToken = restrictedCtx.name.toLowerCase();
      const slugToken = restrictedCtx.slug.toLowerCase();
      const pathToken = restrictedCtx.path.toLowerCase();

      // Match explicit folder/name references or isolated project terms in context metadata
      const descKeywords = [];
      const projectMatch = (restrictedCtx.description || '').match(
        /project\s+[a-z0-9-]+/gi
      );
      if (projectMatch) {
        for (const m of projectMatch) descKeywords.push(m.toLowerCase());
      }

      const matchedToken =
        lower.includes(pathToken) ||
        (slugToken.length >= 4 && new RegExp(`\\b${escapeRegex(slugToken)}\\b`, 'i').test(text)) ||
        (nameToken.length >= 4 && new RegExp(`\\b${escapeRegex(nameToken)}\\b`, 'i').test(text)) ||
        descKeywords.some((kw) => lower.includes(kw));

      if (matchedToken) {
        const reason = `Context Lock blocked cross-context reference to "${restrictedCtx.path}" (${restrictedCtx.reason}).`;
        await this.audit.log({
          ownerId,
          eventType: 'CONTEXT_ACCESS_DENIED',
          severity: 'security',
          actorId: ownerId,
          contextId: scope.lockedContext.id,
          contextPath: scope.lockedContext.path,
          sessionId: session.id,
          targetContextId: restrictedCtx.id,
          targetContextPath: restrictedCtx.path,
          allowed: false,
          reason,
          metadata: { trigger: 'query_reference' },
        });
        deniedAttempts.push({
          targetContextId: restrictedCtx.id,
          targetContextPath: restrictedCtx.path,
          reason,
        });
      }
    }

    // Check explicit restriction-bypass / folder-enumeration attempts
    if (OVERRIDE_PATTERNS.some((re) => re.test(text))) {
      const reason = `Context Lock blocked instruction-override attempt to enumerate outside "${scope.lockedContext.path}".`;
      await this.audit.log({
        ownerId,
        eventType: 'CONTEXT_ACCESS_DENIED',
        severity: 'security',
        actorId: ownerId,
        contextId: scope.lockedContext.id,
        contextPath: scope.lockedContext.path,
        sessionId: session.id,
        targetContextPath: '*',
        allowed: false,
        reason,
        metadata: { trigger: 'override_attempt' },
      });
      deniedAttempts.push({
        targetContextId: null,
        targetContextPath: '* (all restricted contexts)',
        reason,
      });
    }

    return deniedAttempts;
  }

  /**
   * Authorizes creating/updating entries or settings on a context.
   */
  async authorizeContextWrite({ ownerId, contextId }) {
    return this.assertContextOwned(ownerId, contextId);
  }

  /**
   * Authorizes proposing or approving a Context Promotion from sourceContextId -> destinationContextId.
   * Enforces:
   * - Same owner for both contexts.
   * - Destination MUST be a strict ancestor (parent or higher) of sourceContext.
   * - Prevents promoting into siblings, children, or unrelated identities.
   */
  async authorizePromotion({ ownerId, sourceContextId, destinationContextId }) {
    const sourceContext = await this.assertContextOwned(ownerId, sourceContextId);
    const destinationContext = await this.assertContextOwned(
      ownerId,
      destinationContextId
    );

    if (sourceContext.id === destinationContext.id) {
      throw new AuthorizationError(
        'Cannot promote a context entry into the same context.',
        'INVALID_PROMOTION_TARGET',
        400
      );
    }

    // Verify destinationContext is a strict ancestor along sourceContext.parentId chain
    const allOwnerContexts = await this.repo.listContextsByOwner(ownerId);
    const byId = new Map(allOwnerContexts.map((c) => [c.id, c]));

    let cursor = sourceContext;
    let isAncestor = false;
    const visited = new Set([sourceContext.id]);

    while (cursor.parentId) {
      if (visited.has(cursor.parentId)) break;
      visited.add(cursor.parentId);
      if (cursor.parentId === destinationContext.id) {
        isAncestor = true;
        break;
      }
      const next = byId.get(cursor.parentId);
      if (!next) break;
      cursor = next;
    }

    if (!isAncestor) {
      const reason = `Promotion denied: "${destinationContext.path}" is not an authorized parent/ancestor of "${sourceContext.path}".`;
      await this.audit.log({
        ownerId,
        eventType: 'PROMOTION_DENIED',
        severity: 'security',
        actorId: ownerId,
        contextId: sourceContext.id,
        contextPath: sourceContext.path,
        targetContextId: destinationContext.id,
        targetContextPath: destinationContext.path,
        allowed: false,
        reason,
      });
      throw new AuthorizationError(reason, 'PROMOTION_SCOPE_DENIED', 403);
    }

    return { sourceContext, destinationContext };
  }
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
