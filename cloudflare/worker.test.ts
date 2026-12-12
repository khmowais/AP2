import { describe, expect, it } from 'vitest';

import worker from './worker.js';

const TOKEN = 'test-token-abcdefghijklmnop';
const CSV = 'record_type,callsign\noperator,AP2TEST\n';

function makeStore(found = true) {
  return {
    async get(key: string) {
      if (!found || key !== 'directory.csv') return null;
      return new TextEncoder().encode(CSV).buffer;
    },
  };
}

function makeEnv(found = true) {
  return { AP2_TOKEN: TOKEN, AP2_DATA: makeStore(found) };
}

function request(path: string, init?: RequestInit) {
  return new Request(`https://data.example.org${path}`, init);
}

describe('data worker authentication', () => {
  it('rejects requests without a token', async () => {
    const response = await worker.fetch(request('/directory.csv'), makeEnv());
    expect(response.status).toBe(401);
    expect(await response.text()).toBe('Unauthorized');
  });

  it('rejects a wrong token', async () => {
    const response = await worker.fetch(
      request('/directory.csv', { headers: { Authorization: 'Bearer wrong-token-123456' } }),
      makeEnv(),
    );
    expect(response.status).toBe(401);
  });

  it('rejects a malformed Authorization header', async () => {
    const response = await worker.fetch(
      request('/directory.csv', { headers: { Authorization: TOKEN } }),
      makeEnv(),
    );
    expect(response.status).toBe(401);
  });

  it('serves the CSV with a valid token', async () => {
    const response = await worker.fetch(
      request('/directory.csv', { headers: { Authorization: `Bearer ${TOKEN}` } }),
      makeEnv(),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toContain('text/csv');
    expect(response.headers.get('Cache-Control')).toContain('no-store');
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(response.headers.get('Content-Disposition')).toContain('attachment');
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(response.headers.get('X-Robots-Tag')).toContain('noindex');
    expect(await response.text()).toBe(CSV);
  });

  it('answers HEAD without a body', async () => {
    const response = await worker.fetch(
      request('/directory.csv', {
        method: 'HEAD',
        headers: { Authorization: `Bearer ${TOKEN}` },
      }),
      makeEnv(),
    );
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('');
    expect(response.headers.get('Content-Length')).toBe(String(new TextEncoder().encode(CSV).length));
  });

  it('rejects write methods', async () => {
    const response = await worker.fetch(
      request('/directory.csv', {
        method: 'POST',
        headers: { Authorization: `Bearer ${TOKEN}` },
      }),
      makeEnv(),
    );
    expect(response.status).toBe(405);
    expect(response.headers.get('Allow')).toBe('GET, HEAD, OPTIONS');
  });

  it('answers CORS preflight requests without exposing data', async () => {
    const response = await worker.fetch(
      request('/directory.csv', {
        method: 'OPTIONS',
        headers: { Origin: 'https://preview.example', 'Access-Control-Request-Headers': 'authorization' },
      }),
      makeEnv(),
    );
    expect(response.status).toBe(204);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(response.headers.get('Access-Control-Allow-Headers')).toContain('Authorization');
  });

  it('does not expose other paths', async () => {
    for (const path of ['/', '/bucket', '/directory.csv.bak']) {
      const response = await worker.fetch(
        request(path, { headers: { Authorization: `Bearer ${TOKEN}` } }),
        makeEnv(),
      );
      expect(response.status).toBe(404);
    }
  });

  it('reports a missing object without leaking details', async () => {
    const response = await worker.fetch(
      request('/directory.csv', { headers: { Authorization: `Bearer ${TOKEN}` } }),
      makeEnv(false),
    );
    expect(response.status).toBe(404);
    expect(await response.text()).not.toContain('directory.csv');
  });

  it('requires the server token to be configured', async () => {
    const response = await worker.fetch(
      request('/directory.csv', { headers: { Authorization: 'Bearer ' } }),
      { AP2_TOKEN: '', AP2_DATA: makeStore() },
    );
    expect(response.status).toBe(401);
  });
});

describe('setup page', () => {
  it('rejects write methods', async () => {
    const response = await worker.fetch(request('/setup', { method: 'POST' }), makeEnv());
    expect(response.status).toBe(405);
  });

  it('serves an HTML page with a nonce-based CSP and no secret', async () => {
    const response = await worker.fetch(request('/setup'), makeEnv());
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toContain('text/html');
    expect(response.headers.get('Content-Security-Policy')).toContain("default-src 'none'");

    const html = await response.text();
    expect(html).toContain('ap2directory://configure');
    expect(html).toContain('noindex');
    expect(html).not.toContain(TOKEN);
  });
});
