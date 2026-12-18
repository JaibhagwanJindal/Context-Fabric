import { NextResponse } from 'next/server';
import { getPublicSystemStatus } from '@/lib/config/env.mjs';

export async function GET() {
  return NextResponse.json(getPublicSystemStatus());
}
