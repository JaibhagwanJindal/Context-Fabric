import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import {
  getDemoAuthSecret,
  getStorageMode,
  isFirestoreConfigured,
} from '../config/env.mjs';
import { verifyFirebaseIdToken } from '../firebase/admin.mjs';

export const DEMO_SESSION_COOKIE = 'cf_demo_session';

export const DEMO_USERS = {
  'owner-demo-1': {
    uid: 'owner-demo-1',
    email: 'jai@contextfabric.dev',
    displayName: 'Jaibhagwan Jindal (Demo Owner)',
    authProvider: 'demo',
  },
  'owner-demo-2': {
    uid: 'owner-demo-2',
    email: 'external@otherowner.dev',
    displayName: 'External Owner (Isolation Test)',
    authProvider: 'demo',
  },
};

function signPayload(encodedPayload) {
  return crypto
    .createHmac('sha256', getDemoAuthSecret())
    .update(encodedPayload)
    .digest('base64url');
}

export function createDemoSessionToken(user) {
  const payload = {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    authProvider: 'demo',
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = signPayload(encoded);
  return `${encoded}.${signature}`;
}

export function verifyDemoSessionToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) {
    return null;
  }
  const [encoded, signature] = token.split('.');
  if (!encoded || !signature) return null;

  const expected = signPayload(encoded);
  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed.uid || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export class UnauthorizedError extends Error {
  constructor(message = 'Authentication required.') {
    super(message);
    this.name = 'UnauthorizedError';
    this.statusCode = 401;
  }
}

/**
 * Authenticates every protected API request server-side.
 * - In Firestore mode with Firebase tokens: verifies Firebase ID token via Firebase Admin SDK.
 * - In Demo mode (when cloud credentials are not configured): verifies signed demo session cookie/header.
 */
export async function requireAuthenticatedOwner(request) {
  const storageMode = getStorageMode();
  const authHeader = request.headers.get('authorization') || '';

  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (isFirestoreConfigured()) {
      try {
        return await verifyFirebaseIdToken(token);
      } catch (err) {
        throw new UnauthorizedError(`Invalid Firebase ID token: ${err.message}`);
      }
    }
    if (storageMode === 'demo') {
      const demoUser = verifyDemoSessionToken(token);
      if (demoUser) return demoUser;
    }
    throw new UnauthorizedError('Invalid bearer token.');
  }

  if (storageMode === 'demo') {
    const cookieStore = await cookies();
    const demoCookie = cookieStore.get(DEMO_SESSION_COOKIE)?.value;
    const demoUser = verifyDemoSessionToken(demoCookie);
    if (demoUser) {
      return demoUser;
    }
  }

  throw new UnauthorizedError(
    'Unauthenticated request. Sign in via Firebase Auth or start an explicit Demo Mode session.'
  );
}
