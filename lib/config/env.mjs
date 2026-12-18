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

  if (configuredMode === 'firestore') {
    if (!isFirestoreConfigured()) {
      throw new Error(
        'CONTEXT_FABRIC_MODE is set to "firestore", but Firebase Admin / GCP credentials are not configured.'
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
    model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  };
}

export function getDemoAuthSecret() {
  return (
    process.env.DEMO_AUTH_SECRET ||
    'context-fabric-local-demo-signing-secret-do-not-use-in-prod'
  );
}

export function isCloudLoggingEnabled() {
  return (
    process.env.CLOUD_LOGGING_ENABLED === 'true' ||
    process.env.LOG_TO_CLOUD_LOGGING === 'true' ||
    Boolean(process.env.K_SERVICE)
  );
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

  return {
    storageMode,
    storageError,
    firestoreConfigured: isFirestoreConfigured(),
    firebaseClientConfigured: Boolean(
      process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
        process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
    ),
    geminiConfigured: gemini.configured,
    geminiModel: gemini.model,
    cloudLoggingEnabled: isCloudLoggingEnabled(),
    environment: process.env.K_SERVICE ? 'cloud-run' : 'local',
  };
}
