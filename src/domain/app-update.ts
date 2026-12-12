import { z } from 'zod';

/**
 * GitHub Releases metadata for the in-app update check.
 *
 * The app only reads public release data: no token, no telemetry, one request
 * per day at most (or when the user asks).
 */

const releaseAssetSchema = z.object({
  name: z.string().min(1).max(200),
  browser_download_url: z
    .url()
    .max(2048)
    .refine((value) => value.startsWith('https://'), 'Release assets must use HTTPS'),
  size: z.number().nonnegative().optional(),
});

const githubReleaseSchema = z.object({
  tag_name: z.string().min(1).max(120),
  name: z.string().max(200).nullable().optional(),
  body: z.string().max(20000).nullable().optional(),
  html_url: z.url().max(2048),
  draft: z.boolean().optional(),
  prerelease: z.boolean().optional(),
  published_at: z.string().nullable().optional(),
  assets: z.array(releaseAssetSchema).max(50),
});

const apkAssetSchema = z.object({
  name: z.string().min(1).max(200),
  url: z.url().max(2048),
  size: z.number().nonnegative().nullable(),
});

export const appReleaseSchema = z.object({
  version: z.string().min(1).max(40),
  buildNumber: z.number().int().positive().nullable(),
  tagName: z.string().min(1).max(120),
  title: z.string().max(200),
  notes: z.string().max(4000),
  pageUrl: z.url().max(2048),
  apkUrl: z.url().max(2048).nullable(),
  apkAssets: z.array(apkAssetSchema).max(20).default([]),
  apkSizeBytes: z.number().nonnegative().nullable(),
  publishedAt: z.string().nullable(),
});

export type AppRelease = z.infer<typeof appReleaseSchema>;

export function parseStoredRelease(value: unknown): AppRelease | null {
  const result = appReleaseSchema.safeParse(value);
  return result.success ? result.data : null;
}

export class ReleaseParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ReleaseParseError';
  }
}

function firstMatch(value: string, patterns: readonly RegExp[]): number | null {
  for (const pattern of patterns) {
    const match = value.match(pattern);
    if (match) {
      const parsed = Number(match[1]);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return null;
}

export function parseBuildNumber(...candidates: readonly string[]): number | null {
  const patterns = [/-b(\d+)\.apk$/i, /-b(\d+)$/i, /\bbuild[:\s#-]*(\d+)\b/i];
  for (const candidate of candidates) {
    if (!candidate) continue;
    const result = firstMatch(candidate, patterns);
    if (result !== null) return result;
  }
  return null;
}

export function parseVersionName(...candidates: readonly string[]): string | null {
  for (const candidate of candidates) {
    if (!candidate) continue;
    const match = candidate.match(/v?(\d+\.\d+\.\d+)/i);
    if (match) return match[1];
  }
  return null;
}

/** Returns a positive number when `left` is newer than `right`. */
export function compareVersions(left: string, right: string): number {
  const leftParts = left.split('.').map((part) => Number(part) || 0);
  const rightParts = right.split('.').map((part) => Number(part) || 0);
  const length = Math.max(leftParts.length, rightParts.length);

  for (let index = 0; index < length; index += 1) {
    const leftPart = leftParts[index] ?? 0;
    const rightPart = rightParts[index] ?? 0;
    if (leftPart !== rightPart) return leftPart - rightPart;
  }
  return 0;
}

export type InstalledVersion = {
  version: string;
  buildNumber: number | null;
};

export function isReleaseNewer(release: AppRelease, installed: InstalledVersion): boolean {
  if (release.buildNumber !== null && installed.buildNumber !== null) {
    return release.buildNumber > installed.buildNumber;
  }
  return compareVersions(release.version, installed.version) > 0;
}

/** Converts a GitHub API payload into the UI model, or null for drafts/staging builds. */
export function parseLatestRelease(payload: unknown): AppRelease | null {
  const result = githubReleaseSchema.safeParse(payload);
  if (!result.success) {
    throw new ReleaseParseError(
      result.error.issues[0]?.message ?? 'Unrecognised release metadata',
    );
  }

  const release = result.data;
  if (release.draft || release.prerelease) return null;

  const apkAssets = release.assets
    .filter((asset) => asset.name.toLowerCase().endsWith('.apk'))
    .map((asset) => ({ name: asset.name, url: asset.browser_download_url, size: asset.size ?? null }));
  const apkAsset = apkAssets[0] ?? null;
  const version =
    parseVersionName(release.tag_name, release.name ?? '') ??
    release.tag_name.replace(/^v/i, '').slice(0, 32);

  return {
    version,
    buildNumber: parseBuildNumber(apkAsset?.name ?? '', release.tag_name, release.body ?? ''),
    tagName: release.tag_name,
    title: (release.name ?? release.tag_name).slice(0, 120),
    notes: (release.body ?? '').slice(0, 4000),
    pageUrl: release.html_url,
    apkUrl: apkAsset?.url ?? null,
    apkAssets,
    apkSizeBytes: apkAsset?.size ?? null,
    publishedAt: release.published_at ?? null,
  };
}

/**
 * Picks the APK matching the device ABI when split APKs are published.
 * Falls back to the first APK (universal builds, older releases).
 */
export function selectApkUrl(
  release: AppRelease,
  supportedAbis: readonly string[],
): string | null {
  const abis = supportedAbis.map((abi) => abi.toLowerCase());
  const assets = release.apkAssets;

  const byMarker = (marker: string) =>
    assets.find((asset) => asset.name.toLowerCase().includes(marker))?.url ?? null;

  if (abis.includes('arm64-v8a')) {
    const arm64 = byMarker('arm64-v8a') ?? byMarker('arm64');
    if (arm64) return arm64;
  }

  if (abis.includes('armeabi-v7a')) {
    const arm32 = byMarker('armeabi-v7a') ?? byMarker('arm32');
    if (arm32) return arm32;
  }

  const universal = assets.find(
    (asset) => !/arm64|armeabi|arm32|x86/i.test(asset.name),
  );
  return universal?.url ?? release.apkUrl;
}

export function summarizeNotes(notes: string, limit = 400): string {
  const cleaned = notes
    .replace(/\r/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (cleaned.length <= limit) return cleaned;
  return `${cleaned.slice(0, limit - 1).trimEnd()}…`;
}

export function formatApkSize(bytes: number | null): string | null {
  if (!bytes || bytes <= 0) return null;
  const megabytes = bytes / (1024 * 1024);
  return `${megabytes.toFixed(1)} MB`;
}
