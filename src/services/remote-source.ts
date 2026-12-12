import { appConfig } from '@/constants/config';
import type { RemoteConfig } from '@/domain/remote-config';
import { MAX_CSV_BYTES } from '@/services/csv-import';

export class RemoteSourceError extends Error {
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'RemoteSourceError';
    this.status = status;
  }
}

const ACCEPTED_CONTENT_TYPES = [
  'text/csv',
  'text/plain',
  'text/comma-separated-values',
  'application/csv',
  'application/octet-stream',
  'application/vnd.ms-excel',
];

function isAcceptedContentType(value: string | null): boolean {
  if (!value) return true;
  const type = value.split(';')[0]?.trim().toLowerCase() ?? '';
  return type.length === 0 || ACCEPTED_CONTENT_TYPES.includes(type);
}

/**
 * Downloads the CSV from the configured endpoint with the shared bearer token.
 *
 * The endpoint is fetched on every update, so replacing the object in R2 (or the
 * Worker response) is enough to publish new data without new links or app builds.
 */
export async function fetchRemoteCsv(config: RemoteConfig): Promise<{
  text: string;
  sizeBytes: number;
}> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), appConfig.remoteTimeoutMs);

  try {
    const response = await fetch(config.endpoint, {
      method: 'GET',
      headers: {
        Accept: 'text/csv, text/plain;q=0.9, */*;q=0.5',
        Authorization: `Bearer ${config.token}`,
      },
      signal: controller.signal,
    });

    if (response.status === 401 || response.status === 403) {
      throw new RemoteSourceError(
        'The data source rejected the access token. Ask for a new configuration link.',
        response.status,
      );
    }
    if (response.status === 404) {
      throw new RemoteSourceError('The data source has no CSV at that address yet.', 404);
    }
    if (!response.ok) {
      throw new RemoteSourceError(`The data source returned HTTP ${response.status}.`, response.status);
    }
    if (!isAcceptedContentType(response.headers.get('content-type'))) {
      throw new RemoteSourceError('The data source did not return a CSV file.');
    }

    const declaredLength = Number(response.headers.get('content-length') ?? '0');
    if (Number.isFinite(declaredLength) && declaredLength > MAX_CSV_BYTES) {
      throw new RemoteSourceError('The remote CSV is larger than the 5 MB import limit.');
    }

    const text = await response.text();
    if (text.length > MAX_CSV_BYTES) {
      throw new RemoteSourceError('The remote CSV is larger than the 5 MB import limit.');
    }
    if (text.trim().length === 0) {
      throw new RemoteSourceError('The data source returned an empty CSV.');
    }

    return { text, sizeBytes: text.length };
  } finally {
    clearTimeout(timeout);
  }
}
