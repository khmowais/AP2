import Constants from 'expo-constants';

/**
 * Optional integration endpoint for live repeater activity.
 *
 * Set at build time (for example in `.env.local`):
 *   EXPO_PUBLIC_REPEATER_ACTIVITY_URL=https://example.org/ap2/activity
 *
 * The directory itself is *not* configured at build time: operators and
 * repeaters are imported at runtime from a CSV (see docs/CSV-IMPORT.md).
 */
function readEndpoint(value: string | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;

  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    if (url.protocol === 'http:' && !['localhost', '127.0.0.1', '10.0.2.2'].includes(url.hostname)) {
      return null;
    }
    return url.toString();
  } catch {
    return null;
  }
}

const extra = (Constants.expoConfig?.extra ?? {}) as Record<string, unknown>;

const RELEASE_FEED_URL =
  'https://api.github.com/repos/khmowais/AP2/releases/latest';

export const appConfig = {
  repeaterActivityUrl:
    readEndpoint(process.env.EXPO_PUBLIC_REPEATER_ACTIVITY_URL) ??
    readEndpoint(typeof extra.repeaterActivityUrl === 'string' ? extra.repeaterActivityUrl : undefined),
  releaseFeedUrl:
    readEndpoint(process.env.EXPO_PUBLIC_RELEASE_FEED_URL) ?? RELEASE_FEED_URL,
  releasePageUrl: 'https://github.com/khmowais/AP2/releases',
  requestTimeoutMs: 12_000,
  remoteTimeoutMs: 25_000,
  releaseTimeoutMs: 10_000,
  updateCheckIntervalMs: 24 * 60 * 60 * 1000,
  activityPollIntervalMs: 20_000,
  activityStaleAfterMs: 90_000,
  nearbyRadiusOptionsKm: [25, 50, 100, 250] as const,
  defaultNearbyRadiusKm: 50,
} as const;

export const appInfo = {
  name: 'AP2 Directory',
  version: Constants.expoConfig?.version ?? '1.0.0',
  mapAttribution: 'Map boundaries: geoBoundaries (ODbL 1.0). Simplified, not authoritative.',
} as const;
