/**
 * Parsing for the privately distributed remote-source configuration link.
 *
 * Link shape (see docs/CSV-IMPORT.md):
 *   https://host/setup#<base64url({ v, endpoint, token, label })>
 *
 * The payload lives in the fragment so the token is never sent to the Worker or
 * its CDN logs. Direct query parameters are also accepted for manual setup.
 */

export type RemoteConfig = {
  endpoint: string;
  token: string;
  label: string;
};

export class RemoteConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RemoteConfigError';
  }
}

const BASE64URL_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '10.0.2.2']);

export function validateRemoteEndpoint(raw: string): string {
  const value = raw.trim();
  if (value.length === 0) throw new RemoteConfigError('The data endpoint is missing.');
  if (value.length > 2048) throw new RemoteConfigError('The data endpoint is too long.');

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new RemoteConfigError('The data endpoint is not a valid URL.');
  }

  if (url.username || url.password) {
    throw new RemoteConfigError('The data endpoint must not embed credentials.');
  }
  if (url.protocol !== 'https:') {
    if (!(url.protocol === 'http:' && LOCAL_HOSTS.has(url.hostname))) {
      throw new RemoteConfigError('The data endpoint must use HTTPS.');
    }
  }
  if (!url.hostname) throw new RemoteConfigError('The data endpoint is missing a host.');

  return url.toString();
}

export function validateRemoteToken(raw: string): string {
  const token = raw.trim();
  if (token.length < 8) throw new RemoteConfigError('The access token is missing or too short.');
  if (token.length > 512) throw new RemoteConfigError('The access token is too long.');
  if (!/^[\x21-\x7E]+$/.test(token)) {
    throw new RemoteConfigError('The access token contains unsupported characters.');
  }
  return token;
}

function normalizeLabel(raw: unknown): string {
  if (typeof raw !== 'string') return 'Remote data source';
  const label = raw.trim().slice(0, 80);
  return label.length > 0 ? label : 'Remote data source';
}

export function rawBase64UrlToText(payload: string): string {
  const clean = payload.replace(/=+$/, '').replace(/\s+/g, '');
  if (clean.length === 0 || !/^[A-Za-z0-9\-_]+$/.test(clean)) {
    throw new RemoteConfigError('The configuration payload is not valid base64url.');
  }

  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;

  for (const character of clean) {
    const value = BASE64URL_ALPHABET.indexOf(character);
    if (value < 0) throw new RemoteConfigError('The configuration payload is not valid base64url.');
    buffer = (buffer << 6) | value;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >> bits) & 0xff);
    }
  }

  let encoded = '';
  for (const byte of bytes) encoded += `%${byte.toString(16).padStart(2, '0')}`;

  try {
    return decodeURIComponent(encoded);
  } catch {
    throw new RemoteConfigError('The configuration payload is not valid UTF-8.');
  }
}

export function textToBase64Url(text: string): string {
  const bytes: number[] = [];
  for (const character of text) {
    const code = character.codePointAt(0) ?? 0;
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code < 0x10000) {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    } else {
      bytes.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f),
      );
    }
  }

  let output = '';
  for (let index = 0; index < bytes.length; index += 3) {
    const first = bytes[index];
    const second = bytes[index + 1];
    const third = bytes[index + 2];
    output += BASE64URL_ALPHABET[first >> 2];
    output += BASE64URL_ALPHABET[((first & 0x03) << 4) | ((second ?? 0) >> 4)];
    if (second === undefined) break;
    output += BASE64URL_ALPHABET[((second & 0x0f) << 2) | ((third ?? 0) >> 6)];
    if (third === undefined) break;
    output += BASE64URL_ALPHABET[third & 0x3f];
  }
  return output;
}

function decodeConfigPayload(payload: string): RemoteConfig {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBase64UrlToText(payload));
  } catch (error) {
    if (error instanceof RemoteConfigError) throw error;
    throw new RemoteConfigError('The configuration payload is not valid JSON.');
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new RemoteConfigError('The configuration payload has an unexpected shape.');
  }

  const record = parsed as Record<string, unknown>;
  if (record.v !== undefined && record.v !== 1) {
    throw new RemoteConfigError('This configuration link uses an unsupported version.');
  }

  if (typeof record.endpoint !== 'string' || typeof record.token !== 'string') {
    throw new RemoteConfigError('The configuration payload is missing the endpoint or token.');
  }

  return {
    endpoint: validateRemoteEndpoint(record.endpoint),
    token: validateRemoteToken(record.token),
    label: normalizeLabel(record.label),
  };
}

function configFromQuery(url: URL): RemoteConfig | null {
  const endpoint = url.searchParams.get('endpoint');
  const token = url.searchParams.get('token');
  if (!endpoint || !token) return null;
  return {
    endpoint: validateRemoteEndpoint(endpoint),
    token: validateRemoteToken(token),
    label: normalizeLabel(url.searchParams.get('label')),
  };
}

function payloadFromUrl(url: URL): string | null {
  const queryConfig = url.searchParams.get('config');
  if (queryConfig && queryConfig.trim().length > 0) return queryConfig.trim();

  const fragment = url.hash.replace(/^#/, '').trim();
  if (fragment.length === 0) return null;
  if (fragment.toLowerCase().startsWith('config=')) {
    const value = fragment.slice('config='.length).trim();
    return value.length > 0 ? value : null;
  }
  return fragment;
}

/** Accepts a full link or a bare base64url payload. */
export function parseRemoteConfigLink(raw: string): RemoteConfig {
  const link = raw.trim();
  if (link.length === 0) {
    throw new RemoteConfigError('Paste the configuration link you received.');
  }
  if (link.length > 4096) {
    throw new RemoteConfigError('The configuration link is too long.');
  }

  let url: URL | null = null;
  try {
    url = new URL(link);
  } catch {
    url = null;
  }

  if (!url) {
    try {
      return decodeConfigPayload(link);
    } catch {
      throw new RemoteConfigError('That does not look like a valid configuration link.');
    }
  }

  const queryConfig = configFromQuery(url);
  if (queryConfig) return queryConfig;

  const payload = payloadFromUrl(url);
  if (!payload) {
    throw new RemoteConfigError('The link does not contain a data source configuration.');
  }

  return decodeConfigPayload(payload);
}

export function buildRemoteConfigLink(
  config: RemoteConfig,
  baseUrl = 'https://ap2directory.example/setup',
): string {
  const payload = textToBase64Url(
    JSON.stringify({
      v: 1,
      endpoint: config.endpoint,
      token: config.token,
      label: config.label,
    }),
  );
  return `${baseUrl}#${payload}`;
}

export function maskToken(token: string): string {
  if (token.length <= 8) return '••••••••';
  return `••••••••${token.slice(-4)}`;
}

export function endpointHost(endpoint: string): string {
  try {
    return new URL(endpoint).host;
  } catch {
    return endpoint;
  }
}

/** True for app-scheme links and HTTPS links that carry a config payload. */
export function looksLikeConfigLink(raw: string): boolean {
  if (raw.trim().length === 0) return false;
  try {
    const url = new URL(raw.trim());
    if (url.searchParams.get('config') || url.searchParams.get('endpoint')) return true;
    return url.hash.replace(/^#/, '').length > 0;
  } catch {
    return false;
  }
}
