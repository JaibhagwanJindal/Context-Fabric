import { NextResponse } from 'next/server';
import { requireAuthenticatedOwner } from '@/lib/auth/requestAuth.mjs';
import { getRepository } from '@/lib/storage/repository.mjs';
import { AuditService } from '@/lib/services/auditService.mjs';
import { handleApiError } from '@/lib/http/apiResponse.mjs';

export async function GET(request) {
  try {
    const owner = await requireAuthenticatedOwner(request);
    const url = new URL(request.url);
    const limitParam = Number(url.searchParams.get('limit') || '100');
    const limit = Number.isFinite(limitParam)
      ? Math.min(Math.max(limitParam, 1), 250)
      : 100;

    const service = new AuditService(getRepository(owner));
    const events = await service.listByOwner(owner.uid, limit);
    return NextResponse.json({ events });
  } catch (err) {
    return handleApiError(err);
  }
}
