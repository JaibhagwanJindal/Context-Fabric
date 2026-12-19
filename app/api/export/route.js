import { NextResponse } from 'next/server';
import { requireAuthenticatedOwner } from '@/lib/auth/requestAuth.mjs';
import { getRepository } from '@/lib/storage/repository.mjs';
import { ExportService } from '@/lib/services/exportService.mjs';
import { handleApiError } from '@/lib/http/apiResponse.mjs';

export async function POST(request) {
  try {
    const owner = await requireAuthenticatedOwner(request);
    const body = await request.json();
    const service = new ExportService(getRepository(owner));
    const exported = await service.exportData({
      ownerId: owner.uid,
      ownerEmail: owner.email,
      scopeType: body.scopeType || 'workspace',
      contextIds: Array.isArray(body.contextIds) ? body.contextIds : [],
      entryIds: Array.isArray(body.entryIds) ? body.entryIds : [],
      includeDescendants: body.includeDescendants !== false,
      includeConversations: Boolean(body.includeConversations),
      format: body.format === 'markdown' ? 'markdown' : 'json',
    });

    if (body.download === true) {
      return new NextResponse(exported.content, {
        status: 200,
        headers: {
          'Content-Type': exported.mimeType,
          'Content-Disposition': `attachment; filename="${exported.fileName}"`,
        },
      });
    }

    return NextResponse.json(exported);
  } catch (err) {
    return handleApiError(err);
  }
}
