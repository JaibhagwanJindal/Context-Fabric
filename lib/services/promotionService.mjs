import { generateId } from '../storage/repository.mjs';
import {
  AuthorizationError,
  ContextAuthorizationService,
} from '../authorization/contextLock.mjs';
import { AuditService } from './auditService.mjs';

export class PromotionService {
  constructor(repository, authService = null, auditService = null) {
    this.repo = repository;
    this.audit = auditService || new AuditService(repository);
    this.authz = authService || new ContextAuthorizationService(repository, this.audit);
  }

  async listRequests(ownerId) {
    return this.repo.listPromotionRequestsByOwner(ownerId);
  }

  async createProposal({
    ownerId,
    sourceContextId,
    destinationContextId,
    entryId,
    proposedTitle,
    proposedContent,
    rationale = '',
  }) {
    const { sourceContext, destinationContext } = await this.authz.authorizePromotion({
      ownerId,
      sourceContextId,
      destinationContextId,
    });

    const sourceEntry = await this.repo.getEntryById(entryId);
    if (
      !sourceEntry ||
      sourceEntry.ownerId !== ownerId ||
      sourceEntry.contextId !== sourceContext.id
    ) {
      throw new AuthorizationError(
        'Selected entry does not belong to the authorized source context.',
        'INVALID_SOURCE_ENTRY',
        404
      );
    }

    const now = new Date().toISOString();
    const request = {
      id: generateId('promo'),
      ownerId,
      sourceContextId: sourceContext.id,
      sourceContextPath: sourceContext.path,
      destinationContextId: destinationContext.id,
      destinationContextPath: destinationContext.path,
      entryId: sourceEntry.id,
      entryTitle: sourceEntry.title,
      originalContent: sourceEntry.content,
      proposedTitle: String(proposedTitle || sourceEntry.title).trim(),
      proposedContent: String(proposedContent || sourceEntry.content).trim(),
      rationale: String(rationale || '').trim(),
      status: 'pending',
      requestedBy: ownerId,
      reviewedBy: null,
      reviewNote: '',
      promotedEntryId: null,
      createdAt: now,
      reviewedAt: null,
    };

    await this.repo.createPromotionRequest(request);

    await this.audit.log({
      ownerId,
      eventType: 'PROMOTION_PROPOSED',
      severity: 'info',
      actorId: ownerId,
      contextId: sourceContext.id,
      contextPath: sourceContext.path,
      targetContextId: destinationContext.id,
      targetContextPath: destinationContext.path,
      allowed: true,
      reason: `Proposed promoting "${request.proposedTitle}" from "${sourceContext.path}" to "${destinationContext.path}".`,
      metadata: { promotionRequestId: request.id, entryId: sourceEntry.id },
    });

    return request;
  }

  /**
   * Owner-approved promotion workflow:
   * - Validates owner and pending status
   * - Re-validates parent/ancestor promotion authorization
   * - On approval: writes NEW entry with provenance into destinationContext while preserving source entry untouched
   */
  async reviewProposal({ ownerId, requestId, decision, reviewNote = '' }) {
    if (!['approved', 'rejected'].includes(decision)) {
      throw new AuthorizationError(
        'Decision must be "approved" or "rejected".',
        'VALIDATION_ERROR',
        400
      );
    }

    const req = await this.repo.getPromotionRequestById(requestId);
    if (!req) {
      throw new AuthorizationError(
        'Promotion request not found.',
        'PROMOTION_NOT_FOUND',
        404
      );
    }
    if (req.ownerId !== ownerId) {
      await this.audit.log({
        ownerId,
        eventType: 'PROMOTION_DENIED',
        severity: 'security',
        actorId: ownerId,
        targetContextId: req.destinationContextId,
        allowed: false,
        reason: 'Cross-owner promotion review denied.',
      });
      throw new AuthorizationError(
        'Access denied: promotion request belongs to another owner.',
        'CROSS_OWNER_DENIED',
        403
      );
    }
    if (req.status !== 'pending') {
      throw new AuthorizationError(
        `Promotion request has already been ${req.status}.`,
        'PROMOTION_ALREADY_REVIEWED',
        409
      );
    }

    const { sourceContext, destinationContext } = await this.authz.authorizePromotion({
      ownerId,
      sourceContextId: req.sourceContextId,
      destinationContextId: req.destinationContextId,
    });

    const reviewedAt = new Date().toISOString();

    if (decision === 'rejected') {
      const updated = await this.repo.updatePromotionRequest(req.id, {
        status: 'rejected',
        reviewedBy: ownerId,
        reviewNote: String(reviewNote || '').trim(),
        reviewedAt,
      });

      await this.audit.log({
        ownerId,
        eventType: 'PROMOTION_REJECTED',
        severity: 'info',
        actorId: ownerId,
        contextId: sourceContext.id,
        contextPath: sourceContext.path,
        targetContextId: destinationContext.id,
        targetContextPath: destinationContext.path,
        allowed: true,
        reason: `Owner rejected promotion of "${req.proposedTitle}" to "${destinationContext.path}".`,
        metadata: { promotionRequestId: req.id },
      });

      return { request: updated, promotedEntry: null };
    }

    // Approved: create destination entry with explicit provenance; NEVER mutate or delete source entry
    const sourceEntry = await this.repo.getEntryById(req.entryId);
    const promotedEntry = {
      id: generateId('ent'),
      ownerId,
      contextId: destinationContext.id,
      title: req.proposedTitle,
      content: req.proposedContent,
      tags: [...(sourceEntry?.tags || []), 'promoted'],
      sensitivity: sourceEntry?.sensitivity || 'standard',
      isDemoSeed: false,
      provenance: {
        createdBy: ownerId,
        sourceType: 'promotion',
        sourceContextId: sourceContext.id,
        sourceContextPath: sourceContext.path,
        sourceEntryId: req.entryId,
        promotionRequestId: req.id,
        approvedBy: ownerId,
        approvedAt: reviewedAt,
      },
      createdAt: reviewedAt,
      updatedAt: reviewedAt,
    };

    await this.repo.createEntry(promotedEntry);

    const updated = await this.repo.updatePromotionRequest(req.id, {
      status: 'approved',
      reviewedBy: ownerId,
      reviewNote: String(reviewNote || '').trim(),
      promotedEntryId: promotedEntry.id,
      reviewedAt,
    });

    await this.audit.log({
      ownerId,
      eventType: 'PROMOTION_APPROVED',
      severity: 'info',
      actorId: ownerId,
      contextId: sourceContext.id,
      contextPath: sourceContext.path,
      targetContextId: destinationContext.id,
      targetContextPath: destinationContext.path,
      allowed: true,
      reason: `Owner approved promotion of "${req.proposedTitle}" from "${sourceContext.path}" to "${destinationContext.path}". Source context preserved.`,
      metadata: {
        promotionRequestId: req.id,
        promotedEntryId: promotedEntry.id,
        sourceEntryId: req.entryId,
      },
    });

    return { request: updated, promotedEntry };
  }
}
