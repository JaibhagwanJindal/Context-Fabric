import { NextResponse } from 'next/server';
import { requireAuthenticatedOwner } from '@/lib/auth/requestAuth.mjs';
import { getRepository } from '@/lib/storage/repository.mjs';
import { SessionService } from '@/lib/services/sessionService.mjs';
import { handleApiError } from '@/lib/http/apiResponse.mjs';

export async function GET(request, { params }) {
  try {
    const owner = await requireAuthenticatedOwner(request);
    const { sessionId } = await params;
    const service = new SessionService(getRepository());
    const data = await service.getSessionWithScope({
      ownerId: owner.uid,
      sessionId,
    });
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request, { params }) {
  try {
    const owner = await requireAuthenticatedOwner(request);
    const { sessionId } = await params;
    const body = await request.json();
    const service = new SessionService(getRepository());
    if (body.action === 'clear') {
      const updated = await service.clearMessages({
        ownerId: owner.uid,
        sessionId,
      });
      return NextResponse.json({ session: updated });
    }
    return NextResponse.json({ error: 'Unsupported session action.' }, { status: 400 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(request, { params }) {
  try {
    const owner = await requireAuthenticatedOwner(request);
    const { sessionId } = await params;
    const service = new SessionService(getRepository());
    const session = await service.revokeSession({
      ownerId: owner.uid,
      sessionId,
    });
    return NextResponse.json({ session });
  } catch (err) {
    return handleApiError(err);
  }
}
