import { NextResponse } from 'next/server';
import { requireAuthenticatedOwner } from '@/lib/auth/requestAuth.mjs';
import { getRepository } from '@/lib/storage/repository.mjs';
import { ContextService } from '@/lib/services/contextService.mjs';
import { handleApiError } from '@/lib/http/apiResponse.mjs';

export async function GET(request, { params }) {
  try {
    const owner = await requireAuthenticatedOwner(request);
    const { contextId } = await params;
    const service = new ContextService(getRepository(owner));
    const context = await service.getContextDetails(owner.uid, contextId);
    return NextResponse.json({ context });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request, { params }) {
  try {
    const owner = await requireAuthenticatedOwner(request);
    const { contextId } = await params;
    const body = await request.json();
    const service = new ContextService(getRepository(owner));
    const updated = await service.updateContextSettings({
      ownerId: owner.uid,
      contextId,
      name: body.name,
      description: body.description,
      privacy: body.privacy,
      inheritParent: body.inheritParent,
    });
    return NextResponse.json({ context: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(request, { params }) {
  try {
    const owner = await requireAuthenticatedOwner(request);
    const { contextId } = await params;
    const service = new ContextService(getRepository(owner));
    const result = await service.deleteContext({
      ownerId: owner.uid,
      contextId,
    });
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
