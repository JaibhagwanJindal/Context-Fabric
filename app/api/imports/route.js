import { NextResponse } from 'next/server';
import { requireAuthenticatedOwner } from '@/lib/auth/requestAuth.mjs';
import { getRepository } from '@/lib/storage/repository.mjs';
import { ImportService } from '@/lib/services/importService.mjs';
import { handleApiError } from '@/lib/http/apiResponse.mjs';

export async function GET(request) {
  try {
    const owner = await requireAuthenticatedOwner(request);
    const service = new ImportService(getRepository(owner));
    const data = await service.listImports(owner.uid);
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}
