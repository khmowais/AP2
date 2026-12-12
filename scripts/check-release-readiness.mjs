#!/usr/bin/env node
/**
 * Hard gate for public distribution.
 *
 * Checks that written PARS permission is recorded and that the release does not
 * bundle private directory data or credentials.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const COMPLIANCE_PATH = resolve(ROOT, 'src/data/compliance.json');

const REQUIRED_DOCS = [
  'docs/CLOUDFLARE.md',
  'docs/CSV-IMPORT.md',
  'docs/DATA.md',
  'docs/LIVE-ACTIVITY.md',
  'docs/RELEASE.md',
  'docs/RELEASING.md',
  'docs/ARCHITECTURE.md',
];

const FORBIDDEN_BUNDLED_DATA = [
  'src/data/dataset.json',
  'src/data/dataset.demo.json',
  'src/data/operators.json',
  'src/data/repeaters.json',
  'data/source',
];

function walk(directory) {
  if (!existsSync(directory)) return [];
  const entries = [];
  for (const name of readdirSync(directory)) {
    const path = join(directory, name);
    const stats = statSync(path);
    if (stats.isDirectory()) entries.push(...walk(path));
    else entries.push(path);
  }
  return entries;
}

function main() {
  const errors = [];

  if (!existsSync(COMPLIANCE_PATH)) {
    errors.push('src/data/compliance.json is missing');
  } else {
    const compliance = JSON.parse(readFileSync(COMPLIANCE_PATH, 'utf8'));
    const permission = compliance.parsPermission ?? {};

    if (compliance.publicReleaseApproved !== true) {
      errors.push('publicReleaseApproved must be true');
    }
    if (permission.status !== 'granted') {
      errors.push('parsPermission.status must be "granted"');
    }
    if (!permission.grantedBy) errors.push('parsPermission.grantedBy is required');
    if (!permission.grantedAt || Number.isNaN(Date.parse(permission.grantedAt))) {
      errors.push('parsPermission.grantedAt must be an ISO date');
    }
    if (!permission.scope) errors.push('parsPermission.scope is required');
    if (!permission.evidenceReference) {
      errors.push('parsPermission.evidenceReference is required');
    }
  }

  for (const doc of REQUIRED_DOCS) {
    if (!existsSync(resolve(ROOT, doc))) {
      errors.push(`required release documentation is missing: ${doc}`);
    }
  }

  for (const relative of FORBIDDEN_BUNDLED_DATA) {
    if (existsSync(resolve(ROOT, relative))) {
      errors.push(`private/bundled directory data found at ${relative}`);
    }
  }

  const runtimeSources = [
    ...walk(resolve(ROOT, 'src')),
  ].filter((path) => path.endsWith('.json'));

  for (const path of runtimeSources) {
    const relative = path.replace(`${ROOT}/`, '');
    if (relative.includes('/test/') || relative.endsWith('compliance.json')) continue;
    const contents = readFileSync(path, 'utf8');
    if (/"callsign"\s*:/.test(contents) || /"outputFrequencyMHz"\s*:/.test(contents)) {
      errors.push(`bundled JSON appears to contain directory records: ${relative}`);
    }
  }

  const configLinkPattern = /ap2directory:\/\/configure#[A-Za-z0-9_-]{20,}/;
  for (const path of walk(resolve(ROOT, 'src'))) {
    if (!/\.(ts|tsx|js|json|md)$/.test(path)) continue;
    if (configLinkPattern.test(readFileSync(path, 'utf8'))) {
      errors.push(`a configuration link with an embedded token is present in ${path.replace(`${ROOT}/`, '')}`);
    }
  }

  const envFile = resolve(ROOT, '.env');
  if (existsSync(envFile)) {
    const contents = readFileSync(envFile, 'utf8');
    if (/token|secret|password/i.test(contents)) {
      errors.push('.env contains a value that looks like a secret; keep secrets out of the build');
    }
  }

  if (errors.length > 0) {
    console.error('Release checks failed.\n');
    for (const error of errors) console.error(` - ${error}`);
    console.error('\nFix these items, then re-run `npm run release:check`.');
    process.exit(1);
  }

  console.log('Release checks passed:');
  console.log(' - PARS permission and evidence are recorded');
  console.log(' - no directory dataset or private data is bundled');
  console.log(' - required documentation is present');
}

main();
