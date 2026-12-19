import { NextResponse } from 'next/server';
import { requireAuthenticatedOwner } from '@/lib/auth/requestAuth.mjs';
import { getPublicSystemStatus } from '@/lib/config/env.mjs';
import { getRepository } from '@/lib/storage/repository.mjs';
import { handleApiError } from '@/lib/http/apiResponse.mjs';

export async function GET(request) {
  try {
    const owner = await requireAuthenticatedOwner(request);
    const repo = getRepository(owner);
    await repo.upsertUser({
      id: owner.uid,
      email: owner.email,
      displayName: owner.displayName,
      authProvider: owner.authProvider,
    });

    return NextResponse.json({
      user: owner,
      system: getPublicSystemStatus(),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
