import { NextResponse } from 'next/server';
import { requireAuthenticatedOwner } from '@/lib/auth/requestAuth.mjs';
import { getRepository } from '@/lib/storage/repository.mjs';
import { ContextService } from '@/lib/services/contextService.mjs';
import { handleApiError } from '@/lib/http/apiResponse.mjs';

export async function PATCH(request, { params }) {
  try {
    const owner = await requireAuthenticatedOwner(request);
    const { entryId } = await params;
    const body = await request.json();
    const service = new ContextService(getRepository());
    const entry = await service.updateEntry({
      ownerId: owner.uid,
      entryId,
      title: body.title,
      content: body.content,
      tags: body.tags,
      sensitivity: body.sensitivity,
    });
    return NextResponse.json({ entry });
  } catch (err) {
    return handleApiError(err);
  }
}
