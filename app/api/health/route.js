import { NextResponse } from 'next/server';
import { getPublicSystemStatus } from '@/lib/config/env.mjs';

export async function GET() {
  const status = getPublicSystemStatus();
  return NextResponse.json(
    {
      status: status.storageMode === 'misconfigured' ? 'degraded' : 'ok',
      service: 'context-fabric',
      ...status,
      timestamp: new Date().toISOString(),
    },
    { status: status.storageMode === 'misconfigured' ? 500 : 200 }
  );
}
