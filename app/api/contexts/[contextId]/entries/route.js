import { NextResponse } from 'next/server';
import { requireAuthenticatedOwner } from '@/lib/auth/requestAuth.mjs';
import { getRepository } from '@/lib/storage/repository.mjs';
import { ContextService } from '@/lib/services/contextService.mjs';
import { handleApiError } from '@/lib/http/apiResponse.mjs';

export async function POST(request, { params }) {
  try {
    const owner = await requireAuthenticatedOwner(request);
    const { contextId } = await params;
    const body = await request.json();
    const service = new ContextService(getRepository(owner));
    const entry = await service.createEntry({
      ownerId: owner.uid,
      contextId,
      title: body.title,
      content: body.content,
      tags: body.tags,
      sensitivity: body.sensitivity,
    });
    return NextResponse.json({ entry }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
