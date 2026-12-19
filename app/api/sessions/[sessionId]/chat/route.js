import { NextResponse } from 'next/server';
import { requireAuthenticatedOwner } from '@/lib/auth/requestAuth.mjs';
import { getRepository } from '@/lib/storage/repository.mjs';
import { ContextChatService } from '@/lib/gemini/contextChatService.mjs';
import { handleApiError } from '@/lib/http/apiResponse.mjs';

export async function POST(request, { params }) {
  try {
    const owner = await requireAuthenticatedOwner(request);
    const { sessionId } = await params;
    const body = await request.json();
    const chatService = new ContextChatService(getRepository(owner));
    const result = await chatService.sendMessage({
      ownerId: owner.uid,
      sessionId,
      message: body.message,
      requestedContextIds: Array.isArray(body.requestedContextIds)
        ? body.requestedContextIds
        : [],
    });
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
