import { NextResponse } from 'next/server';
import { UnauthorizedError } from '@/lib/auth/requestAuth.mjs';
import { AuthorizationError } from '@/lib/authorization/contextLock.mjs';
import {
  GeminiConfigurationError,
  GeminiUpstreamError,
} from '@/lib/gemini/contextChatService.mjs';
import { ImportValidationError } from '@/lib/import/importParser.mjs';

export function handleApiError(err) {
  if (err instanceof UnauthorizedError) {
    return NextResponse.json(
      { error: err.message, code: 'UNAUTHORIZED' },
      { status: 401 }
    );
  }
  if (err instanceof AuthorizationError) {
    return NextResponse.json(
      { error: err.message, code: err.code, details: err.details || {} },
      { status: err.statusCode || 403 }
    );
  }
  if (err instanceof GeminiConfigurationError) {
    return NextResponse.json(
      { error: err.message, code: 'GEMINI_NOT_CONFIGURED' },
      { status: 503 }
    );
  }
  if (err instanceof GeminiUpstreamError) {
    return NextResponse.json(
      { error: err.message, code: err.code || 'GEMINI_UPSTREAM_ERROR' },
      { status: err.statusCode || 502 }
    );
  }
  if (err instanceof ImportValidationError) {
    return NextResponse.json(
      { error: err.message, code: err.code || 'IMPORT_VALIDATION_ERROR' },
      { status: err.statusCode || 400 }
    );
  }

  const statusCode = err?.statusCode || 500;
  console.error('[Context Fabric API Error]', err);
  return NextResponse.json(
    {
      error: statusCode === 500 ? 'Internal server error.' : err.message,
      code: 'API_ERROR',
    },
    { status: statusCode }
  );
}
