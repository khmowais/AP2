#!/usr/bin/env node
/**
 * Sets the Android versionCode before `expo prebuild` in CI.
 *
 * Version *name* stays in app.json (bump it for user-facing releases);
 * versionCode must increase on every uploaded build, so CI derives it from the
 * workflow run number.
 *
 * Usage: node scripts/ci/apply-build-number.mjs 1042
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const APP_JSON = resolve(ROOT, 'app.json');

const raw = process.argv[2];
const buildNumber = Number(raw);

if (!Number.isInteger(buildNumber) || buildNumber < 1 || buildNumber > 2_100_000_000) {
  console.error(`Invalid build number: ${raw}`);
  process.exit(1);
}

const config = JSON.parse(readFileSync(APP_JSON, 'utf8'));
config.expo ??= {};
config.expo.android ??= {};
config.expo.android.versionCode = buildNumber;

writeFileSync(APP_JSON, `${JSON.stringify(config, null, 2)}\n`);
console.log(`Android versionCode set to ${buildNumber}`);
