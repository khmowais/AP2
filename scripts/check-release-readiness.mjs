#!/usr/bin/env node
/**
 * Hard gate for public distribution.
 *
 * This script intentionally fails until written PARS permission is recorded in
 * src/data/compliance.json. Do not bypass it for app-store or public hosting
 * builds.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const COMPLIANCE_PATH = resolve(ROOT, 'src/data/compliance.json');

function fail(message) {
  console.error(`RELEASE BLOCKED: ${message}`);
}

function main() {
  if (!existsSync(COMPLIANCE_PATH)) {
    fail('src/data/compliance.json is missing');
    process.exit(1);
  }

  const compliance = JSON.parse(readFileSync(COMPLIANCE_PATH, 'utf8'));
  const permission = compliance.parsPermission ?? {};
  const errors = [];

  if (compliance.publicReleaseApproved !== true) {
    errors.push('publicReleaseApproved must be true');
  }
  if (permission.status !== 'granted') {
    errors.push('parsPermission.status must be "granted"');
  }
  if (!permission.grantedBy || typeof permission.grantedBy !== 'string') {
    errors.push('parsPermission.grantedBy is required');
  }
  if (!permission.grantedAt || Number.isNaN(Date.parse(permission.grantedAt))) {
    errors.push('parsPermission.grantedAt must be an ISO date');
  }
  if (!permission.scope || typeof permission.scope !== 'string') {
    errors.push('parsPermission.scope is required (what may be published and where)');
  }
  if (!permission.evidenceReference || typeof permission.evidenceReference !== 'string') {
    errors.push('parsPermission.evidenceReference is required');
  }

  const requiredDocs = [
    'docs/DATA.md',
    'docs/DATA-UPDATES.md',
    'docs/LIVE-ACTIVITY.md',
    'docs/RELEASE.md',
    'docs/ARCHITECTURE.md',
  ];
  for (const doc of requiredDocs) {
    if (!existsSync(resolve(ROOT, doc))) {
      errors.push(`required release documentation is missing: ${doc}`);
    }
  }

  const datasetPath = resolve(ROOT, 'src/data/dataset.json');
  if (!existsSync(datasetPath)) {
    errors.push('src/data/dataset.json is missing');
  } else {
    const dataset = JSON.parse(readFileSync(datasetPath, 'utf8'));
    if (!Array.isArray(dataset.operators) || dataset.operators.length === 0) {
      errors.push('bundled dataset has no operators');
    }
    if (!Array.isArray(dataset.sources) || dataset.sources.length === 0) {
      errors.push('bundled dataset has no sources');
    }
  }

  if (errors.length > 0) {
    console.error('Public release is not permitted yet.\n');
    for (const error of errors) console.error(` - ${error}`);
    console.error(
      '\nRecord the permission and evidence in src/data/compliance.json, then re-run this check.',
    );
    process.exit(1);
  }

  console.log('Release gate passed: PARS permission and release prerequisites are recorded.');
}

main();
