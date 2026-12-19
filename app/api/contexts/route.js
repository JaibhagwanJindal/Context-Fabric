import { NextResponse } from 'next/server';
import { requireAuthenticatedOwner } from '@/lib/auth/requestAuth.mjs';
import { getRepository } from '@/lib/storage/repository.mjs';
import { ContextService } from '@/lib/services/contextService.mjs';
import { handleApiError } from '@/lib/http/apiResponse.mjs';

export async function GET(request) {
  try {
    const owner = await requireAuthenticatedOwner(request);
    const service = new ContextService(getRepository(owner));
    const contexts = await service.listOwnerHierarchy(owner.uid);
    return NextResponse.json({ contexts });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request) {
  try {
    const owner = await requireAuthenticatedOwner(request);
    const body = await request.json();
    const service = new ContextService(getRepository(owner));
    const created = await service.createContext({
      ownerId: owner.uid,
      parentId: body.parentId || null,
      name: body.name,
      slug: body.slug,
      description: body.description,
      kind: body.kind,
      privacy: body.privacy,
      inheritParent: Boolean(body.inheritParent),
    });
    return NextResponse.json({ context: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
