import { NextResponse } from 'next/server';
import { requireAuthenticatedOwner } from '@/lib/auth/requestAuth.mjs';
import { getRepository } from '@/lib/storage/repository.mjs';
import { PromotionService } from '@/lib/services/promotionService.mjs';
import { handleApiError } from '@/lib/http/apiResponse.mjs';

export async function PATCH(request, { params }) {
  try {
    const owner = await requireAuthenticatedOwner(request);
    const { requestId } = await params;
    const body = await request.json();
    const service = new PromotionService(getRepository(owner));
    const result = await service.reviewProposal({
      ownerId: owner.uid,
      requestId,
      decision: body.decision,
      reviewNote: body.reviewNote,
    });
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
