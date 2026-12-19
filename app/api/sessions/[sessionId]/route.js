import { NextResponse } from 'next/server';
import { requireAuthenticatedOwner } from '@/lib/auth/requestAuth.mjs';
import { getRepository } from '@/lib/storage/repository.mjs';
import { SessionService } from '@/lib/services/sessionService.mjs';
import { handleApiError } from '@/lib/http/apiResponse.mjs';

export async function GET(request, { params }) {
  try {
    const owner = await requireAuthenticatedOwner(request);
    const { sessionId } = await params;
    const service = new SessionService(getRepository(owner));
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
    const service = new SessionService(getRepository(owner));
    if (body.action === 'clear') {
      const updated = await service.clearMessages({
        ownerId: owner.uid,
        sessionId,
      });
      return NextResponse.json({ session: updated });
    }
    if (body.action === 'rename') {
      const updated = await service.renameSession({
        ownerId: owner.uid,
        sessionId,
        label: body.label,
      });
      return NextResponse.json({ session: updated });
    }
    if (body.action === 'archive' || body.action === 'unarchive') {
      const updated = await service.archiveSession({
        ownerId: owner.uid,
        sessionId,
        archived: body.action === 'archive',
      });
      return NextResponse.json({ session: updated });
    }
    if (body.action === 'move') {
      const moved = await service.moveSessionContext({
        ownerId: owner.uid,
        sessionId,
        targetContextId: body.targetContextId,
      });
      return NextResponse.json(moved);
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
    const url = new URL(request.url);
    const permanent = url.searchParams.get('permanent') === 'true';
    const service = new SessionService(getRepository(owner));
    if (permanent) {
      const result = await service.deleteSession({
        ownerId: owner.uid,
        sessionId,
      });
      return NextResponse.json(result);
    }
    const session = await service.revokeSession({
      ownerId: owner.uid,
      sessionId,
    });
    return NextResponse.json({ session });
  } catch (err) {
    return handleApiError(err);
  }
}
