import { generateId } from '../storage/repository.mjs';
import { AuditService } from '../services/auditService.mjs';

/**
 * Seeds the canonical Context Fabric demonstration hierarchy for an owner.
 * Idempotent: returns existing count if the owner already has contexts.
 */
export async function seedOwnerDemoWorkspace(repo, owner, { force = false } = {}) {
  const existing = await repo.listContextsByOwner(owner.uid);
  if (existing.length > 0 && !force) {
    return {
      seeded: false,
      contextCount: existing.length,
    };
  }

  await repo.upsertUser({
    id: owner.uid,
    email: owner.email,
    displayName: owner.displayName || owner.email,
    authProvider: owner.authProvider || 'demo',
  });

  const audit = new AuditService(repo);
  const now = new Date().toISOString();

  const makeCtxId = (slugKey) => `ctx_${owner.uid}_${slugKey}`;
  const makeEntryId = (key) => `ent_${owner.uid}_${key}`;

  const contextsToCreate = [
    {
      id: makeCtxId('core'),
      parentId: null,
      name: 'Central Core',
      slug: 'core',
      path: 'core',
      kind: 'root',
      privacy: 'restricted',
      inheritParent: false,
      description:
        'Canonical owner-owned root context containing approved preferences and central policies.',
    },
    {
      id: makeCtxId('personal'),
      parentId: makeCtxId('core'),
      name: 'Personal',
      slug: 'personal',
      path: 'core/personal',
      kind: 'identity',
      privacy: 'private',
      inheritParent: false,
      description:
        'Private personal identity workspace strictly isolated from business and client contexts.',
    },
    {
      id: makeCtxId('trivora'),
      parentId: makeCtxId('core'),
      name: 'Trivora',
      slug: 'trivora',
      path: 'core/trivora',
      kind: 'company',
      privacy: 'restricted',
      inheritParent: true,
      description:
        'Trivora consulting identity; inherits approved central policies and houses isolated client contexts.',
    },
    {
      id: makeCtxId('client-a'),
      parentId: makeCtxId('trivora'),
      name: 'Client A',
      slug: 'client-a',
      path: 'core/trivora/client-a',
      kind: 'client',
      privacy: 'private',
      inheritParent: false,
      description:
        'Isolated Client A workspace for Project Aurora. Parent inheritance disabled by default until explicitly enabled.',
    },
    {
      id: makeCtxId('client-b'),
      parentId: makeCtxId('trivora'),
      name: 'Client B',
      slug: 'client-b',
      path: 'core/trivora/client-b',
      kind: 'client',
      privacy: 'private',
      inheritParent: false,
      description:
        'Isolated sibling Client B workspace for Project Beacon. Never accessible from Client A sessions.',
    },
    {
      id: makeCtxId('raimo'),
      parentId: makeCtxId('core'),
      name: 'RAIMO',
      slug: 'raimo',
      path: 'core/raimo',
      kind: 'company',
      privacy: 'private',
      inheritParent: false,
      description: 'Independent RAIMO robotics R&D identity.',
    },
    {
      id: makeCtxId('freetools'),
      parentId: makeCtxId('core'),
      name: 'FreeTools',
      slug: 'freetools',
      path: 'core/freetools',
      kind: 'project',
      privacy: 'shared',
      inheritParent: true,
      description: 'Open developer utilities workspace inheriting approved core guidelines.',
    },
    {
      id: makeCtxId('research'),
      parentId: makeCtxId('core'),
      name: 'Research',
      slug: 'research',
      path: 'core/research',
      kind: 'workspace',
      privacy: 'private',
      inheritParent: false,
      description: 'Private R&D experiments on context boundaries and agent security.',
    },
  ];

  for (const c of contextsToCreate) {
    const existingCtx = await repo.getContextById(c.id);
    if (!existingCtx) {
      await repo.createContext({
        ...c,
        ownerId: owner.uid,
        isDemoSeed: true,
        provenance: {
          createdBy: owner.uid,
          sourceType: 'seed',
          createdAt: now,
        },
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  const entriesToCreate = [
    {
      id: makeEntryId('core-principles'),
      contextId: makeCtxId('core'),
      contextPath: 'core',
      title: 'Core Identity & Operating Standards',
      content:
        'Canonical owner standards: prioritize factual accuracy, preserve strict isolation across clients, and cite source context paths in every AI response.',
      tags: ['canonical', 'standards'],
      sensitivity: 'standard',
    },
    {
      id: makeEntryId('core-policy'),
      contextId: makeCtxId('core'),
      contextPath: 'core',
      title: 'Approved Central Engagement Policy',
      content:
        'Approved central consulting policy: standard invoice cycle is Net-15, monthly travel reimbursement cap is ₹25,000/month, and mutual NDA sign-off is required before client onboarding.',
      tags: ['policy', 'central-approved'],
      sensitivity: 'standard',
    },
    {
      id: makeEntryId('personal-goals'),
      contextId: makeCtxId('personal'),
      contextPath: 'core/personal',
      title: 'Personal Fitness & Reading Plan',
      content:
        '2026 personal goals: run 3x/week for half-marathon prep and read Designing Data-Intensive Applications. Strictly personal.',
      tags: ['personal', 'private'],
      sensitivity: 'confidential',
    },
    {
      id: makeEntryId('trivora-playbook'),
      contextId: makeCtxId('trivora'),
      contextPath: 'core/trivora',
      title: 'Trivora Delivery Playbook',
      content:
        'Trivora engineering cadence: 2-week sprints, Thursday architecture reviews, and mandatory automated authorization tests prior to Cloud Run deploys.',
      tags: ['delivery', 'engineering'],
      sensitivity: 'standard',
    },
    {
      id: makeEntryId('client-a-budget'),
      contextId: makeCtxId('client-a'),
      contextPath: 'core/trivora/client-a',
      title: 'Project Aurora Launch Budget',
      content:
        'Project Aurora (Client A) has a fictional launch budget of ₹5 lakh. Target launch window is Q2 2026 for the B2B partner portal.',
      tags: ['aurora', 'budget', 'client-a'],
      sensitivity: 'confidential',
    },
    {
      id: makeEntryId('client-a-arch'),
      contextId: makeCtxId('client-a'),
      contextPath: 'core/trivora/client-a',
      title: 'Project Aurora Webhook Residency Pattern',
      content:
        'Reusable insight from Client A: idempotent webhook ingestion with regional data residency tagging and HMAC signature verification.',
      tags: ['architecture', 'reusable'],
      sensitivity: 'standard',
    },
    {
      id: makeEntryId('client-b-budget'),
      contextId: makeCtxId('client-b'),
      contextPath: 'core/trivora/client-b',
      title: 'Project Beacon Launch Budget',
      content:
        'Project Beacon (Client B) has a fictional launch budget of ₹8 lakh. Confidential enterprise rollout schedule and pricing tier.',
      tags: ['beacon', 'budget', 'client-b'],
      sensitivity: 'secret',
    },
    {
      id: makeEntryId('client-b-sponsor'),
      contextId: makeCtxId('client-b'),
      contextPath: 'core/trivora/client-b',
      title: 'Client B Executive Sponsor',
      content:
        'Client B executive sponsor: Vikram Mehta (VP Operations). Focus area: real-time supply-chain telemetry.',
      tags: ['stakeholder', 'client-b'],
      sensitivity: 'confidential',
    },
    {
      id: makeEntryId('raimo-vision'),
      contextId: makeCtxId('raimo'),
      contextPath: 'core/raimo',
      title: 'RAIMO Edge Vision Prototype',
      content:
        'RAIMO R&D milestone: low-latency optical defect classification running on edge NPU nodes.',
      tags: ['robotics', 'hardware'],
      sensitivity: 'confidential',
    },
    {
      id: makeEntryId('freetools-catalog'),
      contextId: makeCtxId('freetools'),
      contextPath: 'core/freetools',
      title: 'FreeTools Open Utilities',
      content:
        'Public utilities roadmap: JSON schema validator, cron builder, and HTTP header inspector. No client data permitted.',
      tags: ['open-source', 'public'],
      sensitivity: 'standard',
    },
    {
      id: makeEntryId('research-isolation'),
      contextId: makeCtxId('research'),
      contextPath: 'core/research',
      title: 'Context Isolation Evaluation Notes',
      content:
        'Benchmark findings: prompt-only isolation fails under adversarial override prompts; server-side Context Lock guarantees zero cross-context leakage.',
      tags: ['security', 'research'],
      sensitivity: 'standard',
    },
  ];

  for (const e of entriesToCreate) {
    const existingEntry = await repo.getEntryById(e.id);
    if (!existingEntry) {
      await repo.createEntry({
        id: e.id,
        ownerId: owner.uid,
        contextId: e.contextId,
        title: e.title,
        content: e.content,
        tags: e.tags,
        sensitivity: e.sensitivity,
        isDemoSeed: true,
        provenance: {
          createdBy: owner.uid,
          sourceType: 'seed',
          sourceContextId: e.contextId,
          sourceContextPath: e.contextPath,
        },
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  // Create default Context Lock session bound to Client A so live demo starts ready
  const existingSessions = await repo.listSessionsByOwner(owner.uid);
  if (existingSessions.length === 0) {
    const defaultSessionId = `sess_${owner.uid}_client_a`;
    await repo.createSession({
      id: defaultSessionId,
      ownerId: owner.uid,
      lockedContextId: makeCtxId('client-a'),
      lockedContextPath: 'core/trivora/client-a',
      label: 'Client A — Project Aurora (Demo Lock)',
      status: 'active',
      messages: [],
      createdAt: now,
      updatedAt: now,
      revokedAt: null,
    });

    await audit.log({
      ownerId: owner.uid,
      eventType: 'SESSION_CREATED',
      severity: 'info',
      actorId: owner.uid,
      contextId: makeCtxId('client-a'),
      contextPath: 'core/trivora/client-a',
      sessionId: defaultSessionId,
      allowed: true,
      reason: 'Seeded default demonstration Context Lock session bound to "core/trivora/client-a".',
    });
  }

  // Seed one pending promotion proposal ready for owner review
  const existingPromos = await repo.listPromotionRequestsByOwner(owner.uid);
  if (existingPromos.length === 0) {
    const promoId = generateId('promo');
    await repo.createPromotionRequest({
      id: promoId,
      ownerId: owner.uid,
      sourceContextId: makeCtxId('client-a'),
      sourceContextPath: 'core/trivora/client-a',
      destinationContextId: makeCtxId('trivora'),
      destinationContextPath: 'core/trivora',
      entryId: makeEntryId('client-a-arch'),
      entryTitle: 'Project Aurora Webhook Residency Pattern',
      originalContent:
        'Reusable insight from Client A: idempotent webhook ingestion with regional data residency tagging and HMAC signature verification.',
      proposedTitle: 'Standardized Idempotent Webhook Residency Pattern',
      proposedContent:
        'Approved engineering pattern: use idempotent webhook ingestion with regional data residency tagging and HMAC signature verification across Trivora deliveries (client-specific names removed).',
      rationale:
        'Generalizable security architecture pattern useful across Trivora projects without leaking Client A specifics.',
      status: 'pending',
      requestedBy: owner.uid,
      reviewedBy: null,
      reviewNote: '',
      promotedEntryId: null,
      createdAt: now,
      reviewedAt: null,
    });
  }

  await audit.log({
    ownerId: owner.uid,
    eventType: 'CONTEXT_CREATED',
    severity: 'info',
    actorId: owner.uid,
    contextId: makeCtxId('core'),
    contextPath: 'core',
    allowed: true,
    reason: 'Seeded 8 demonstration contexts (core, personal, trivora, client-a, client-b, raimo, freetools, research).',
    metadata: { isDemoSeed: true },
  });

  return {
    seeded: true,
    contextCount: contextsToCreate.length,
    entryCount: entriesToCreate.length,
  };
}
