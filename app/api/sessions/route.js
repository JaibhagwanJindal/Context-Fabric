import { NextResponse } from 'next/server';
import { requireAuthenticatedOwner } from '@/lib/auth/requestAuth.mjs';
import { getRepository } from '@/lib/storage/repository.mjs';
import { SessionService } from '@/lib/services/sessionService.mjs';
import { handleApiError } from '@/lib/http/apiResponse.mjs';

export async function GET(request) {
  try {
    const owner = await requireAuthenticatedOwner(request);
    const service = new SessionService(getRepository(owner));
    const sessions = await service.listSessions(owner.uid);
    return NextResponse.json({ sessions });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request) {
  try {
    const owner = await requireAuthenticatedOwner(request);
    const body = await request.json();
    const service = new SessionService(getRepository(owner));
    const result = await service.createSession({
      ownerId: owner.uid,
      contextId: body.contextId,
      label: body.label,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
