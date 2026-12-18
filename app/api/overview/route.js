import { NextResponse } from 'next/server';
import { requireAuthenticatedOwner } from '@/lib/auth/requestAuth.mjs';
import { getPublicSystemStatus } from '@/lib/config/env.mjs';
import { getRepository } from '@/lib/storage/repository.mjs';
import { handleApiError } from '@/lib/http/apiResponse.mjs';

export async function GET(request) {
  try {
    const owner = await requireAuthenticatedOwner(request);
    const repo = getRepository();

    const [contexts, entries, sessions, promotions, auditEvents] = await Promise.all([
      repo.listContextsByOwner(owner.uid),
      repo.listEntriesByOwner(owner.uid),
      repo.listSessionsByOwner(owner.uid),
      repo.listPromotionRequestsByOwner(owner.uid),
      repo.listAuditEventsByOwner(owner.uid, 200),
    ]);

    const activeSessions = sessions.filter((s) => s.status === 'active');
    const isolationEvents = auditEvents.filter((e) => e.allowed === false);
    const pendingPromotions = promotions.filter((p) => p.status === 'pending');

    return NextResponse.json({
      owner,
      system: getPublicSystemStatus(),
      metrics: {
        totalContexts: contexts.length,
        totalEntries: entries.length,
        activeSessions: activeSessions.length,
        isolationEvents: isolationEvents.length,
        pendingPromotions: pendingPromotions.length,
      },
      activeSessions: activeSessions.slice(0, 5),
      recentActivity: auditEvents.slice(0, 12),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
