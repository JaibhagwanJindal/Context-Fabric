#!/usr/bin/env node
/**
 * Standalone seed script for Context Fabric.
 * Works with both Firestore (when Firebase Admin credentials are configured)
 * and local Demo Mode storage.
 *
 * Usage:
 *   node scripts/seed.mjs [ownerUid] [ownerEmail]
 */
import path from 'node:path';
import fs from 'node:fs';
import { getRepository } from '../lib/storage/repository.mjs';
import { getStorageMode } from '../lib/config/env.mjs';
import { seedOwnerDemoWorkspace } from '../lib/seed/demoData.mjs';

// Load .env.local if present when running standalone
const envLocalPath = path.join(process.cwd(), '.env.local');
if (fs.existsSync(envLocalPath)) {
  const lines = fs.readFileSync(envLocalPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf('=');
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    let val = trimmed.slice(idx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

async function main() {
  const uid = process.argv[2] || 'owner-demo-1';
  const email = process.argv[3] || 'jai@contextfabric.dev';
  const mode = getStorageMode();
  const repo = getRepository();

  console.log(`[Context Fabric] Seeding workspace for "${uid}" (${email}) in ${mode.toUpperCase()} mode...`);
  const result = await seedOwnerDemoWorkspace(repo, {
    uid,
    email,
    displayName: 'Jaibhagwan Jindal',
    authProvider: mode === 'firestore' ? 'firebase' : 'demo',
  });

  console.log('[Context Fabric] Seed result:', JSON.stringify(result, null, 2));
}

main().catch((err) => {
  console.error('[Context Fabric] Seed failed:', err);
  process.exit(1);
});
