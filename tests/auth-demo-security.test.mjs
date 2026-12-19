import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDemoSessionToken,
  createIsolatedDemoIdentity,
  verifyDemoSessionToken,
} from '../lib/auth/demoToken.mjs';
import { MemoryRepository } from '../lib/storage/repository.mjs';
import { seedOwnerDemoWorkspace } from '../lib/seed/demoData.mjs';

test('16. Passwordless demo tokens reject forgery, tampering, expiry, and non-demo UIDs in production mode', () => {
  const identity = createIsolatedDemoIdentity();
  assert.ok(identity.uid.startsWith('demo_'), 'Server-minted demo UID must use demo_ namespace');
  assert.equal(identity.isDemo, true);
  assert.equal(identity.authProvider, 'demo');

  const validToken = createDemoSessionToken(identity, 60_000);
  const verified = verifyDemoSessionToken(validToken, { storageMode: 'firestore' });
  assert.ok(verified, 'Valid demo token should verify in firestore mode');
  assert.equal(verified.uid, identity.uid);
  assert.equal(verified.isDemo, true);

  // Forged signature rejected
  const [payloadB64, sig] = validToken.split('.');
  const forgedSig = sig.slice(0, -2) + (sig.endsWith('aa') ? 'bb' : 'aa');
  assert.equal(
    verifyDemoSessionToken(`${payloadB64}.${forgedSig}`, { storageMode: 'firestore' }),
    null,
    'Forged demo cookie signature must be rejected'
  );

  // Tampered payload rejected
  const tamperedPayload = Buffer.from(
    JSON.stringify({
      uid: 'firebase_real_owner_uid',
      email: 'victim@company.com',
      displayName: 'Victim',
      authProvider: 'demo',
      isDemo: true,
      exp: Date.now() + 60_000,
    })
  ).toString('base64url');
  assert.equal(
    verifyDemoSessionToken(`${tamperedPayload}.${sig}`, { storageMode: 'firestore' }),
    null,
    'Tampered payload must be rejected'
  );

  // Expired token rejected
  const expiredToken = createDemoSessionToken(identity, -5_000);
  assert.equal(
    verifyDemoSessionToken(expiredToken, { storageMode: 'firestore' }),
    null,
    'Expired demo session token must be rejected'
  );

  // Non-demo_ UID rejected in production firestore mode even if signed
  const nonNamespacedToken = createDemoSessionToken(
    {
      uid: 'real_firebase_uid_123',
      email: 'owner@company.com',
      displayName: 'Real Owner',
    },
    60_000
  );
  assert.equal(
    verifyDemoSessionToken(nonNamespacedToken, { storageMode: 'firestore' }),
    null,
    'Production mode must reject demo tokens whose UID is outside demo_ namespace'
  );
});

test('17. Demo workspace reset (deleteOwnerData) clears only the target demo owner without touching other owners', async () => {
  const repo = new MemoryRepository();
  const demoA = createIsolatedDemoIdentity();
  const demoB = createIsolatedDemoIdentity();

  await seedOwnerDemoWorkspace(repo, demoA);
  await seedOwnerDemoWorkspace(repo, demoB);

  assert.equal((await repo.listContextsByOwner(demoA.uid)).length, 8);
  assert.equal((await repo.listContextsByOwner(demoB.uid)).length, 8);

  await repo.deleteOwnerData(demoA.uid);

  assert.equal((await repo.listContextsByOwner(demoA.uid)).length, 0);
  assert.equal((await repo.listEntriesByOwner(demoA.uid)).length, 0);
  assert.equal((await repo.listContextsByOwner(demoB.uid)).length, 8);
  assert.equal((await repo.listEntriesByOwner(demoB.uid)).length, 11);
});
