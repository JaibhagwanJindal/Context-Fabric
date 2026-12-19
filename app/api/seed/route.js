import { NextResponse } from 'next/server';
import { requireAuthenticatedOwner } from '@/lib/auth/requestAuth.mjs';
import { getRepository } from '@/lib/storage/repository.mjs';
import { seedOwnerDemoWorkspace } from '@/lib/seed/demoData.mjs';
import { handleApiError } from '@/lib/http/apiResponse.mjs';

export async function POST(request) {
  try {
    const owner = await requireAuthenticatedOwner(request);
    let body = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }

    const repo = getRepository(owner);

    // Demo sessions may reset ONLY their own isolated sandbox workspace cleanly.
    if (body.reset === true) {
      if (!owner.isDemo && owner.authProvider !== 'demo') {
        return NextResponse.json(
          { error: 'Workspace reset is only available in isolated Demo Mode sessions.' },
          { status: 403 }
        );
      }
      await repo.deleteOwnerData(owner.uid);
      const result = await seedOwnerDemoWorkspace(repo, owner, { force: true });
      return NextResponse.json({ ...result, reset: true });
    }

    const result = await seedOwnerDemoWorkspace(repo, owner, {
      force: Boolean(body.force),
    });

    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
