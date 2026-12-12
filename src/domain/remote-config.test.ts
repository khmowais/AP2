import { describe, expect, it } from 'vitest';

import {
  buildRemoteConfigLink,
  endpointHost,
  looksLikeConfigLink,
  maskToken,
  parseRemoteConfigLink,
  rawBase64UrlToText,
  RemoteConfigError,
  textToBase64Url,
  validateRemoteEndpoint,
  validateRemoteToken,
} from '@/domain/remote-config';

const CONFIG = {
  endpoint: 'https://data.example.org/ap2/directory.csv',
  token: 'super-secret-token-123',
  label: 'AP2 Directory',
};

describe('base64url helpers', () => {
  it('round-trips ASCII and non-ASCII text', () => {
    for (const text of ['hello', '{"a":1}', 'Karāchi — لاہور']) {
      expect(rawBase64UrlToText(textToBase64Url(text))).toBe(text);
    }
  });

  it('rejects invalid payloads', () => {
    expect(() => rawBase64UrlToText('***')).toThrow(RemoteConfigError);
    expect(() => rawBase64UrlToText('')).toThrow(RemoteConfigError);
  });
});

describe('validateRemoteEndpoint', () => {
  it('accepts HTTPS', () => {
    expect(validateRemoteEndpoint('https://example.org/data.csv')).toBe(
      'https://example.org/data.csv',
    );
  });

  it('accepts localhost HTTP for development', () => {
    expect(validateRemoteEndpoint('http://localhost:8000/data.csv')).toContain('localhost');
    expect(validateRemoteEndpoint('http://10.0.2.2:8000/data.csv')).toContain('10.0.2.2');
  });

  it('rejects plain HTTP on the public internet', () => {
    expect(() => validateRemoteEndpoint('http://example.org/data.csv')).toThrow(/HTTPS/);
  });

  it('rejects credentials in the URL', () => {
    expect(() => validateRemoteEndpoint('https://user:pass@example.org/data.csv')).toThrow(
      /credentials/,
    );
  });

  it('rejects empty or malformed values', () => {
    expect(() => validateRemoteEndpoint('')).toThrow(RemoteConfigError);
    expect(() => validateRemoteEndpoint('not a url')).toThrow(RemoteConfigError);
  });
});

describe('validateRemoteToken', () => {
  it('accepts a normal token', () => {
    expect(validateRemoteToken(' abc12345 ')).toBe('abc12345');
  });

  it('rejects short, long or whitespace tokens', () => {
    expect(() => validateRemoteToken('short')).toThrow(RemoteConfigError);
    expect(() => validateRemoteToken('x'.repeat(600))).toThrow(RemoteConfigError);
    expect(() => validateRemoteToken('has space in it')).toThrow(RemoteConfigError);
  });
});

describe('parseRemoteConfigLink', () => {
  it('parses the canonical fragment link', () => {
    const link = buildRemoteConfigLink(CONFIG);
    expect(parseRemoteConfigLink(link)).toEqual(CONFIG);
  });

  it('parses #config= fragments', () => {
    const payload = textToBase64Url(JSON.stringify({ v: 1, ...CONFIG }));
    expect(parseRemoteConfigLink(`https://example.org/setup#config=${payload}`)).toEqual(CONFIG);
  });

  it('parses ?config= query links', () => {
    const payload = textToBase64Url(JSON.stringify({ v: 1, ...CONFIG }));
    expect(parseRemoteConfigLink(`https://example.org/setup?config=${payload}`)).toEqual(CONFIG);
  });

  it('parses direct endpoint/token query links', () => {
    const link = `https://example.org/setup?endpoint=${encodeURIComponent(
      CONFIG.endpoint,
    )}&token=${CONFIG.token}&label=${encodeURIComponent(CONFIG.label)}`;
    expect(parseRemoteConfigLink(link)).toEqual(CONFIG);
  });

  it('parses the app scheme', () => {
    const payload = textToBase64Url(JSON.stringify({ v: 1, ...CONFIG }));
    expect(parseRemoteConfigLink(`ap2directory://configure#${payload}`)).toEqual(CONFIG);
  });

  it('parses a bare base64url payload', () => {
    const payload = textToBase64Url(JSON.stringify({ v: 1, ...CONFIG }));
    expect(parseRemoteConfigLink(payload)).toEqual(CONFIG);
  });

  it('defaults a missing label', () => {
    const payload = textToBase64Url(
      JSON.stringify({ v: 1, endpoint: CONFIG.endpoint, token: CONFIG.token }),
    );
    expect(parseRemoteConfigLink(payload).label).toBe('Remote data source');
  });

  it('round-trips a four-byte emoji label', () => {
    const config = { ...CONFIG, label: 'AP2 📻' };
    expect(parseRemoteConfigLink(buildRemoteConfigLink(config))).toEqual(config);
  });

  it('rejects a link that is too long', () => {
    expect(() => parseRemoteConfigLink(`https://example.org/#${'a'.repeat(5000)}`)).toThrow(
      /too long/,
    );
  });

  it('rejects payloads that are invalid JSON or not an object', () => {
    expect(() =>
      parseRemoteConfigLink(`https://example.org/#${textToBase64Url('not json')}`),
    ).toThrow(/not valid JSON/);
    expect(() => parseRemoteConfigLink(`https://example.org/#${textToBase64Url('[]')}`)).toThrow(
      /unexpected shape/,
    );
  });

  it('rejects invalid UTF-8 and invalid base64url', () => {
    expect(() => rawBase64UrlToText('ww')).toThrow(/UTF-8/);
    expect(() => parseRemoteConfigLink('%%%not-base64%%%')).toThrow(RemoteConfigError);
  });

  it('rejects empty, malformed and unsupported links', () => {
    expect(() => parseRemoteConfigLink('')).toThrow(RemoteConfigError);
    expect(() => parseRemoteConfigLink('https://example.org/setup')).toThrow(/does not contain/);

    const future = textToBase64Url(JSON.stringify({ v: 2, ...CONFIG }));
    expect(() => parseRemoteConfigLink(`https://example.org/setup#${future}`)).toThrow(/version/);

    const missingToken = textToBase64Url(JSON.stringify({ v: 1, endpoint: CONFIG.endpoint }));
    expect(() => parseRemoteConfigLink(`https://example.org/setup#${missingToken}`)).toThrow(
      /missing the endpoint or token/,
    );
  });

  it('rejects insecure endpoints inside a valid payload', () => {
    const payload = textToBase64Url(
      JSON.stringify({ v: 1, endpoint: 'http://example.org/data.csv', token: CONFIG.token }),
    );
    expect(() => parseRemoteConfigLink(`https://example.org/setup#${payload}`)).toThrow(/HTTPS/);
  });
});

describe('link helpers', () => {
  it('masks all but the last four token characters', () => {
    expect(maskToken('super-secret-token-123')).toBe('••••••••-123');
    expect(maskToken('short')).toBe('••••••••');
  });

  it('extracts the endpoint host', () => {
    expect(endpointHost('https://data.example.org/ap2/directory.csv')).toBe('data.example.org');
    expect(endpointHost('not a url')).toBe('not a url');
  });

  it('handles a fragment with an empty config value', () => {
    expect(() => parseRemoteConfigLink('https://example.org/setup#config=')).toThrow(
      /does not contain/,
    );
  });

  it('recognises config links', () => {
    expect(looksLikeConfigLink(buildRemoteConfigLink(CONFIG))).toBe(true);
    expect(looksLikeConfigLink('ap2directory://configure#abc')).toBe(true);
    expect(looksLikeConfigLink('https://example.org/plain')).toBe(false);
    expect(looksLikeConfigLink('')).toBe(false);
  });
});
