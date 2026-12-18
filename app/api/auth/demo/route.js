import { NextResponse } from 'next/server';
import { getStorageMode } from '@/lib/config/env.mjs';
import {
  DEMO_SESSION_COOKIE,
  DEMO_USERS,
  createDemoSessionToken,
} from '@/lib/auth/requestAuth.mjs';
import { getRepository } from '@/lib/storage/repository.mjs';
import { seedOwnerDemoWorkspace } from '@/lib/seed/demoData.mjs';

export async function POST(request) {
  if (getStorageMode() !== 'demo') {
    return NextResponse.json(
      {
        error:
          'Demo sign-in is disabled when running in production Firestore mode. Use Firebase Authentication.',
      },
      { status: 403 }
    );
  }

  let body = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const requestedUserId = body.userId || 'owner-demo-1';
  const demoUser = DEMO_USERS[requestedUserId];
  if (!demoUser) {
    return NextResponse.json(
      { error: 'Unknown demo user profile.' },
      { status: 400 }
    );
  }

  const repo = getRepository();
  await seedOwnerDemoWorkspace(repo, demoUser);

  const token = createDemoSessionToken(demoUser);
  const res = NextResponse.json({
    user: demoUser,
    storageMode: 'demo',
  });

  res.cookies.set(DEMO_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });

  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ signedOut: true });
  res.cookies.set(DEMO_SESSION_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return res;
}
