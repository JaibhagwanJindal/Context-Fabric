import { NextResponse } from 'next/server';
import { requireAuthenticatedOwner } from '@/lib/auth/requestAuth.mjs';
import { getRepository } from '@/lib/storage/repository.mjs';
import { ImportService } from '@/lib/services/importService.mjs';
import { handleApiError } from '@/lib/http/apiResponse.mjs';

export async function POST(request) {
  try {
    const owner = await requireAuthenticatedOwner(request);
    const body = await request.json();
    const service = new ImportService(getRepository(owner));
    const result = await service.commitImport({
      ownerId: owner.uid,
      destinationContextId: body.destinationContextId,
      source: body.source,
      fileName: body.fileName,
      selectedConversations: body.selectedConversations,
      selectedEntries: body.selectedEntries,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
