import Constants from 'expo-constants';

/**
 * Optional integration endpoints.
 *
 * Set these in the build environment (for example `.env.local`):
 *   EXPO_PUBLIC_DIRECTORY_DATA_URL=https://example.org/ap2/dataset.json
 *   EXPO_PUBLIC_REPEATER_ACTIVITY_URL=https://example.org/ap2/activity
 *
 * When unset, the app stays fully offline and the live-activity panel explains
 * that no repeater control system has been configured.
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

export const appConfig = {
  directoryDataUrl:
    readEndpoint(process.env.EXPO_PUBLIC_DIRECTORY_DATA_URL) ??
    readEndpoint(typeof extra.directoryDataUrl === 'string' ? extra.directoryDataUrl : undefined),
  repeaterActivityUrl:
    readEndpoint(process.env.EXPO_PUBLIC_REPEATER_ACTIVITY_URL) ??
    readEndpoint(typeof extra.repeaterActivityUrl === 'string' ? extra.repeaterActivityUrl : undefined),
  requestTimeoutMs: 12_000,
  activityPollIntervalMs: 20_000,
  activityStaleAfterMs: 90_000,
  automaticSyncIntervalMs: 6 * 60 * 60 * 1000,
  nearbyRadiusOptionsKm: [25, 50, 100, 250] as const,
  defaultNearbyRadiusKm: 50,
} as const;

export const appInfo = {
  name: 'AP2 Directory',
  version: Constants.expoConfig?.version ?? '1.0.0',
  mapAttribution: 'Map boundaries: geoBoundaries (ODbL 1.0). Simplified, not authoritative.',
} as const;
