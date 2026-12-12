import { appConfig } from '@/constants/config';
import { parseLatestRelease, type AppRelease } from '@/domain/app-update';

export class ReleaseFeedError extends Error {
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'ReleaseFeedError';
    this.status = status;
  }
}

/**
 * Reads the latest published GitHub Release.
 *
 * One unauthenticated request; GitHub allows 60 per hour per IP, which is far
 * above the once-per-day schedule the app uses.
 */
export async function fetchLatestRelease(): Promise<AppRelease | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), appConfig.releaseTimeoutMs);

  try {
    const response = await fetch(appConfig.releaseFeedUrl, {
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      signal: controller.signal,
    });

    if (response.status === 404) return null;
    if (!response.ok) {
      throw new ReleaseFeedError(
        response.status === 403
          ? 'GitHub is rate-limiting update checks. Try again later.'
          : `GitHub returned HTTP ${response.status}.`,
        response.status,
      );
    }

    const payload: unknown = await response.json();
    return parseLatestRelease(payload);
  } finally {
    clearTimeout(timeout);
  }
}
