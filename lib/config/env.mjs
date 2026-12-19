import crypto from 'node:crypto';

/**
 * Server-side environment configuration for Context Fabric.
 * Never import this module into client components.
 */

export function isFirestoreConfigured() {
  const projectId =
    process.env.FIREBASE_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT || '';
  const hasExplicitServiceAccount = Boolean(
    process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY
  );
  const hasCloudRunAdc = Boolean(
    process.env.K_SERVICE || process.env.GOOGLE_APPLICATION_CREDENTIALS
  );

  return Boolean(projectId && (hasExplicitServiceAccount || hasCloudRunAdc));
}

export function getStorageMode() {
  const configuredMode = (process.env.CONTEXT_FABRIC_MODE || 'auto').toLowerCase();

  if (configuredMode === 'demo') {
    return 'demo';
  }

  if (configuredMode === 'firestore' || configuredMode === 'production') {
    if (!isFirestoreConfigured()) {
      throw new Error(
        `CONTEXT_FABRIC_MODE is set to "${configuredMode}", but Firebase Admin / GCP credentials are not configured.`
      );
    }
    return 'firestore';
  }

  return isFirestoreConfigured() ? 'firestore' : 'demo';
}

export function getGeminiConfig() {
  return {
    apiKey: process.env.GEMINI_API_KEY || '',
    configured: Boolean(process.env.GEMINI_API_KEY),
    model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  };
}

export function getDemoAuthSecret() {
  if (process.env.DEMO_AUTH_SECRET) {
    return process.env.DEMO_AUTH_SECRET;
  }
  // In production/Cloud Run, derive an unforgeable deterministic signing key from
  // server-only secrets so demo cookies cannot be forged and work across instances.
  if (process.env.K_SERVICE || process.env.GEMINI_API_KEY) {
    const seedMaterial = [
      'context-fabric-demo-hmac-v1',
      process.env.GEMINI_API_KEY || '',
      process.env.FIREBASE_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT || '',
      process.env.K_SERVICE || 'local',
    ].join(':');
    return crypto.createHash('sha256').update(seedMaterial).digest('hex');
  }
  return 'context-fabric-local-demo-signing-secret-do-not-use-in-prod';
}

export function isPublicDemoEnabled() {
  return process.env.CONTEXT_FABRIC_DISABLE_PUBLIC_DEMO !== 'true';
}

export function isCloudLoggingEnabled() {
  return (
    process.env.CLOUD_LOGGING_ENABLED === 'true' ||
    process.env.LOG_TO_CLOUD_LOGGING === 'true' ||
    Boolean(process.env.K_SERVICE)
  );
}

export function getPublicFirebaseClientConfig() {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY || '';
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || '';
  if (!apiKey || !projectId) {
    return null;
  }
  return {
    apiKey,
    authDomain:
      process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ||
      `${projectId}.firebaseapp.com`,
    projectId,
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || '',
    messagingSenderId:
      process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '',
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || '',
  };
}

export function getPublicSystemStatus() {
  let storageMode = 'demo';
  let storageError = null;
  try {
    storageMode = getStorageMode();
  } catch (err) {
    storageMode = 'misconfigured';
    storageError = err.message;
  }

  const gemini = getGeminiConfig();
  const firebaseClientConfig = getPublicFirebaseClientConfig();

  return {
    storageMode,
    storageError,
    demoEnabled: isPublicDemoEnabled(),
    firestoreConfigured: isFirestoreConfigured(),
    firebaseClientConfigured: Boolean(firebaseClientConfig),
    firebaseClientConfig,
    geminiConfigured: gemini.configured,
    geminiModel: gemini.model,
    cloudLoggingEnabled: isCloudLoggingEnabled(),
    environment: process.env.K_SERVICE ? 'cloud-run' : 'local',
  };
}
