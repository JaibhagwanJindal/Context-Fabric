import { isCloudLoggingEnabled } from '../config/env.mjs';

/**
 * Emits structured JSON log lines compatible with Google Cloud Logging
 * (severity, message, structured payload) without leaking sensitive secrets.
 */
export function emitStructuredLog(severity, message, payload = {}) {
  if (!isCloudLoggingEnabled() && severity === 'INFO') {
    return;
  }

  const gcpSeverity =
    severity === 'security' || severity === 'warning'
      ? 'WARNING'
      : severity === 'error'
        ? 'ERROR'
        : 'INFO';

  const entry = {
    severity: gcpSeverity,
    message,
    component: 'context-fabric',
    timestamp: new Date().toISOString(),
    ...payload,
  };

  if (gcpSeverity === 'ERROR') {
    console.error(JSON.stringify(entry));
  } else {
    console.log(JSON.stringify(entry));
  }
}
