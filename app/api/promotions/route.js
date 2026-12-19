import { NextResponse } from 'next/server';
import { requireAuthenticatedOwner } from '@/lib/auth/requestAuth.mjs';
import { getRepository } from '@/lib/storage/repository.mjs';
import { PromotionService } from '@/lib/services/promotionService.mjs';
import { handleApiError } from '@/lib/http/apiResponse.mjs';

export async function GET(request) {
  try {
    const owner = await requireAuthenticatedOwner(request);
    const service = new PromotionService(getRepository(owner));
    const requests = await service.listRequests(owner.uid);
    return NextResponse.json({ requests });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request) {
  try {
    const owner = await requireAuthenticatedOwner(request);
    const body = await request.json();
    const service = new PromotionService(getRepository(owner));
    const created = await service.createProposal({
      ownerId: owner.uid,
      sourceContextId: body.sourceContextId,
      destinationContextId: body.destinationContextId,
      entryId: body.entryId,
      proposedTitle: body.proposedTitle,
      proposedContent: body.proposedContent,
      rationale: body.rationale,
    });
    return NextResponse.json({ request: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
