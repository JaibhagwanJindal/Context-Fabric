import { cookies } from 'next/headers';
import {
  getStorageMode,
  isFirestoreConfigured,
  isPublicDemoEnabled,
} from '../config/env.mjs';
import { verifyFirebaseIdToken } from '../firebase/admin.mjs';
import {
  DEMO_SESSION_COOKIE,
  DEMO_SESSION_TTL_MS,
  DEMO_USERS,
  createDemoSessionToken,
  createIsolatedDemoIdentity,
  verifyDemoSessionToken,
} from './demoToken.mjs';

export {
  DEMO_SESSION_COOKIE,
  DEMO_SESSION_TTL_MS,
  DEMO_USERS,
  createDemoSessionToken,
  createIsolatedDemoIdentity,
  verifyDemoSessionToken,
};

export class UnauthorizedError extends Error {
  constructor(message = 'Authentication required.') {
    super(message);
    this.name = 'UnauthorizedError';
    this.statusCode = 401;
  }
}

/**
 * Authenticates every protected API request server-side.
 * - If Authorization Bearer is present: verifies Firebase ID token (in Firestore mode) or
 *   local demo bearer token (in local demo mode). NEVER falls back to demo cookie on failure.
 * - Otherwise, if an explicit signed Demo Mode cookie is present and public demo is enabled:
 *   verifies signature, expiry, and namespace, returning an isolated demo session identity.
 */
export async function requireAuthenticatedOwner(request) {
  const storageMode = getStorageMode();
  const authHeader = request.headers.get('authorization') || '';

  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (isFirestoreConfigured()) {
      try {
        const verified = await verifyFirebaseIdToken(token);
        return {
          ...verified,
          isDemo: false,
          role: 'owner',
        };
      } catch (err) {
        throw new UnauthorizedError(`Invalid Firebase ID token: ${err.message}`);
      }
    }
    if (storageMode === 'demo') {
      const demoUser = verifyDemoSessionToken(token, { storageMode });
      if (demoUser) return demoUser;
    }
    throw new UnauthorizedError('Invalid bearer token.');
  }

  if (storageMode === 'demo' || isPublicDemoEnabled()) {
    const cookieStore = await cookies();
    const demoCookie = cookieStore.get(DEMO_SESSION_COOKIE)?.value;
    const demoUser = verifyDemoSessionToken(demoCookie, { storageMode });
    if (demoUser) {
      return demoUser;
    }
  }

  throw new UnauthorizedError(
    'Unauthenticated request. Sign in via Firebase Auth or start an explicit Demo Mode session.'
  );
}
