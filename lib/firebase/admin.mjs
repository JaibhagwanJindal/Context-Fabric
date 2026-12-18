import { initializeApp, getApps, cert, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { isFirestoreConfigured } from '../config/env.mjs';

let cachedApp = null;

function getFirebaseAdminApp() {
  if (cachedApp) return cachedApp;

  const existingApps = getApps();
  if (existingApps.length > 0) {
    cachedApp = existingApps[0];
    return cachedApp;
  }

  if (!isFirestoreConfigured()) {
    throw new Error('Firebase Admin is not configured in the current environment.');
  }

  const projectId =
    process.env.FIREBASE_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

  if (clientEmail && privateKey) {
    cachedApp = initializeApp({
      credential: cert({
        projectId,
        clientEmail,
        privateKey,
      }),
      projectId,
    });
  } else {
    cachedApp = initializeApp({
      credential: applicationDefault(),
      projectId,
    });
  }

  return cachedApp;
}

export function getAdminAuth() {
  return getAuth(getFirebaseAdminApp());
}

export function getAdminDb() {
  return getFirestore(getFirebaseAdminApp());
}

/**
 * Verifies a Firebase ID Token sent by the client.
 * Fails closed if token is invalid or Firebase Admin is unavailable.
 */
export async function verifyFirebaseIdToken(idToken) {
  if (!idToken || typeof idToken !== 'string') {
    throw new Error('Missing Firebase ID token.');
  }
  const auth = getAdminAuth();
  const decoded = await auth.verifyIdToken(idToken, true);
  return {
    uid: decoded.uid,
    email: decoded.email || `${decoded.uid}@firebase.user`,
    displayName: decoded.name || decoded.email || 'Context Owner',
    authProvider: 'firebase',
  };
}
