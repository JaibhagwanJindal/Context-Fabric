import crypto from 'node:crypto';
import { getDemoAuthSecret, getStorageMode } from '../config/env.mjs';

export const DEMO_SESSION_COOKIE = 'cf_demo_session';
export const DEMO_SESSION_TTL_MS = 1000 * 60 * 60 * 4; // 4 hours

export const DEMO_USERS = {
  'owner-demo-1': {
    uid: 'owner-demo-1',
    email: 'jai@contextfabric.dev',
    displayName: 'Jaibhagwan Jindal (Demo Owner)',
    authProvider: 'demo',
    isDemo: true,
    role: 'demo',
  },
  'owner-demo-2': {
    uid: 'owner-demo-2',
    email: 'external@otherowner.dev',
    displayName: 'External Owner (Isolation Test)',
    authProvider: 'demo',
    isDemo: true,
    role: 'demo',
  },
};

/**
 * Mints a fresh server-generated isolated demo identity.
 * Never derived from client input.
 */
export function createIsolatedDemoIdentity() {
  const tokenHex = crypto.randomBytes(8).toString('hex');
  return {
    uid: `demo_${tokenHex}`,
    email: `demo-${tokenHex.slice(0, 6)}@demo.contextfabric.local`,
    displayName: 'Demo Explorer',
    authProvider: 'demo',
    isDemo: true,
    role: 'demo',
  };
}

function signPayload(encodedPayload) {
  return crypto
    .createHmac('sha256', getDemoAuthSecret())
    .update(encodedPayload)
    .digest('base64url');
}

export function createDemoSessionToken(user, ttlMs = DEMO_SESSION_TTL_MS) {
  const now = Date.now();
  const payload = {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    authProvider: 'demo',
    isDemo: true,
    role: 'demo',
    iat: now,
    exp: now + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = signPayload(encoded);
  return `${encoded}.${signature}`;
}

export function verifyDemoSessionToken(token, { storageMode = null } = {}) {
  if (!token || typeof token !== 'string') {
    return null;
  }
  const parts = token.split('.');
  if (parts.length !== 2) {
    return null;
  }
  const [encoded, signature] = parts;
  if (!encoded || !signature) return null;

  const expected = signPayload(encoded);
  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (
      !parsed ||
      typeof parsed.uid !== 'string' ||
      !parsed.uid ||
      parsed.authProvider !== 'demo' ||
      parsed.isDemo !== true ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= Date.now()
    ) {
      return null;
    }

    const effectiveMode = storageMode || getStorageMode();
    // In production Firestore mode, only server-minted demo_* identities are valid demo tokens.
    if (effectiveMode === 'firestore' && !parsed.uid.startsWith('demo_')) {
      return null;
    }

    return {
      uid: parsed.uid,
      email: parsed.email || 'demo@demo.contextfabric.local',
      displayName: parsed.displayName || 'Demo Explorer',
      authProvider: 'demo',
      isDemo: true,
      role: 'demo',
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}
