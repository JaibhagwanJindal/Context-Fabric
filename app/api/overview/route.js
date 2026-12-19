import { NextResponse } from 'next/server';
import { requireAuthenticatedOwner } from '@/lib/auth/requestAuth.mjs';
import { getPublicSystemStatus } from '@/lib/config/env.mjs';
import { getRepository } from '@/lib/storage/repository.mjs';
import { handleApiError } from '@/lib/http/apiResponse.mjs';

export async function GET(request) {
  try {
    const owner = await requireAuthenticatedOwner(request);
    const repo = getRepository(owner);

    const [contexts, entries, sessions, promotions, auditEvents, importBatches, importedConversations] =
      await Promise.all([
        repo.listContextsByOwner(owner.uid),
        repo.listEntriesByOwner(owner.uid),
        repo.listSessionsByOwner(owner.uid),
        repo.listPromotionRequestsByOwner(owner.uid),
        repo.listAuditEventsByOwner(owner.uid, 200),
        repo.listImportBatchesByOwner(owner.uid, 10),
        repo.listImportedConversationsByOwner(owner.uid, 50),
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
        totalImports: importBatches.length,
        importedConversations: importedConversations.length,
      },
      activeSessions: activeSessions.slice(0, 5),
      recentConversations: sessions.slice(0, 5).map((s) => ({
        id: s.id,
        label: s.label,
        lockedContextPath: s.lockedContextPath,
        status: s.status,
        messageCount: Array.isArray(s.messages) ? s.messages.length : 0,
        updatedAt: s.updatedAt || s.createdAt,
      })),
      recentImports: importBatches.slice(0, 5),
      recentActivity: auditEvents.slice(0, 12),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
