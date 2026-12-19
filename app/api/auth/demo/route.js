import { NextResponse } from 'next/server';
import { getStorageMode, isPublicDemoEnabled } from '@/lib/config/env.mjs';
import {
  DEMO_SESSION_COOKIE,
  DEMO_SESSION_TTL_MS,
  DEMO_USERS,
  createDemoSessionToken,
  createIsolatedDemoIdentity,
} from '@/lib/auth/requestAuth.mjs';
import { getRepository } from '@/lib/storage/repository.mjs';
import { seedOwnerDemoWorkspace } from '@/lib/seed/demoData.mjs';

function isSecureCookieEnvironment() {
  return process.env.NODE_ENV === 'production' || Boolean(process.env.K_SERVICE);
}

/**
 * Starts an explicit, passwordless, time-limited Demo Mode session.
 * - In production Firestore mode: NEVER trusts a client-supplied owner/user ID; always mints
 *   a fresh server-generated `demo_<hex>` identity routed to isolated `demo_*` collections.
 * - In local demo sandbox mode: supports default demo owner or local owner-switching for testing.
 */
export async function POST(request) {
  const storageMode = getStorageMode();
  if (storageMode !== 'demo' && !isPublicDemoEnabled()) {
    return NextResponse.json(
      { error: 'Public Demo Mode is disabled on this deployment.' },
      { status: 403 }
    );
  }

  let body = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  let demoUser;
  if (storageMode === 'demo') {
    const requestedUserId = body?.userId || 'owner-demo-1';
    demoUser = DEMO_USERS[requestedUserId];
    if (!demoUser) {
      return NextResponse.json(
        { error: 'Unknown local demo user profile.' },
        { status: 400 }
      );
    }
  } else {
    // Production mode: strictly ignore any client-supplied userId/ownerId
    demoUser = createIsolatedDemoIdentity();
  }

  const repo = getRepository(demoUser);
  await seedOwnerDemoWorkspace(repo, demoUser);

  const token = createDemoSessionToken(demoUser, DEMO_SESSION_TTL_MS);
  const res = NextResponse.json({
    user: demoUser,
    demo: true,
    storageMode,
    expiresInSeconds: Math.floor(DEMO_SESSION_TTL_MS / 1000),
  });

  res.cookies.set(DEMO_SESSION_COOKIE, token, {
    httpOnly: true,
    secure: isSecureCookieEnvironment(),
    sameSite: 'lax',
    path: '/',
    maxAge: Math.floor(DEMO_SESSION_TTL_MS / 1000),
  });

  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ signedOut: true });
  res.cookies.set(DEMO_SESSION_COOKIE, '', {
    httpOnly: true,
    secure: isSecureCookieEnvironment(),
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return res;
}
