#!/usr/bin/env node
/**
 * Builds the private configuration links for the app.
 *
 * The token is read from a file so it never appears in shell history. The output
 * file contains secrets: keep it outside the repository and mode 600.
 *
 * Usage:
 *   node scripts/make-config-link.mjs \
 *     --endpoint https://worker.example.workers.dev/directory.csv \
 *     --token-file /path/to/worker-token.txt \
 *     --label "AP2 Directory" \
 *     --out /path/to/config-links.txt
 */
import { readFileSync, writeFileSync, chmodSync } from 'node:fs';

function parseArgs(argv) {
  const args = {};
  for (let index = 0; index < argv.length; index += 1) {
    const key = argv[index];
    const value = argv[index + 1];
    if (!key.startsWith('--') || value === undefined) continue;
    args[key.slice(2)] = value;
    index += 1;
  }
  return args;
}

const args = parseArgs(process.argv.slice(2));

if (!args.endpoint || !args['token-file']) {
  console.error(
    'Usage: node scripts/make-config-link.mjs --endpoint <url> --token-file <path> [--label <name>] [--out <path>]',
  );
  process.exit(1);
}

const endpoint = new URL(args.endpoint);
if (endpoint.protocol !== 'https:' && endpoint.hostname !== 'localhost') {
  console.error('The endpoint must use HTTPS (localhost is allowed for testing).');
  process.exit(1);
}

const token = readFileSync(args['token-file'], 'utf8').trim();
if (!/^[\x21-\x7E]{8,512}$/.test(token)) {
  console.error('The token file is empty or contains unsupported characters.');
  process.exit(1);
}

const label = (args.label ?? 'AP2 Directory').trim().slice(0, 80) || 'AP2 Directory';

const payload = Buffer.from(
  JSON.stringify({ v: 1, endpoint: endpoint.toString(), token, label }),
  'utf8',
).toString('base64url');

const setupUrl = `${endpoint.origin}/setup#${payload}`;
const appUrl = `ap2directory://configure#${payload}`;

const output = `AP2 Directory configuration links
Generated: ${new Date().toISOString()}
Endpoint: ${endpoint.toString()}
Label: ${label}

Share this HTTPS link privately (WhatsApp, one-to-one):
${setupUrl}

Direct app link:
${appUrl}

Keep this file private. Anyone with these links can download the directory.
`;

if (args.out) {
  writeFileSync(args.out, output, { mode: 0o600 });
  chmodSync(args.out, 0o600);
  console.log(`Wrote configuration links to ${args.out} (mode 600)`);
} else {
  console.log(output);
}
