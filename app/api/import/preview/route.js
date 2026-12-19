import { NextResponse } from 'next/server';
import { requireAuthenticatedOwner } from '@/lib/auth/requestAuth.mjs';
import { getRepository } from '@/lib/storage/repository.mjs';
import { ImportService } from '@/lib/services/importService.mjs';
import { handleApiError } from '@/lib/http/apiResponse.mjs';

export async function POST(request) {
  try {
    const owner = await requireAuthenticatedOwner(request);
    const contentType = request.headers.get('content-type') || '';
    const service = new ImportService(getRepository(owner));

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const file = formData.get('file');
      const source = String(formData.get('source') || 'generic-json');

      if (!file || typeof file.arrayBuffer !== 'function') {
        return NextResponse.json(
          { error: 'Please select a file to upload.', code: 'IMPORT_VALIDATION_ERROR' },
          { status: 400 }
        );
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      const preview = await service.previewImport({
        ownerId: owner.uid,
        source,
        fileName: file.name || 'upload.json',
        buffer,
      });
      return NextResponse.json({ preview });
    }

    const body = await request.json();
    const preview = await service.previewImport({
      ownerId: owner.uid,
      source: body.source || 'generic-json',
      fileName: body.fileName || 'import.json',
      contentText: body.contentText || '',
    });
    return NextResponse.json({ preview });
  } catch (err) {
    return handleApiError(err);
  }
}
