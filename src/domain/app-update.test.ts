import { describe, expect, it } from 'vitest';

import {
  compareVersions,
  formatApkSize,
  isReleaseNewer,
  parseBuildNumber,
  parseLatestRelease,
  parseStoredRelease,
  parseVersionName,
  selectApkUrl,
  ReleaseParseError,
  summarizeNotes,
} from '@/domain/app-update';

const releasePayload = {
  tag_name: 'v1.2.0-b1042',
  name: 'AP2 Directory v1.2.0',
  body: '## Changes\n- Added CSV import\n- Fixed map labels\n\nBuild: 1042',
  html_url: 'https://github.com/khmowais/AP2/releases/tag/v1.2.0-b1042',
  draft: false,
  prerelease: false,
  published_at: '2026-12-20T10:00:00.000Z',
  assets: [
    {
      name: 'ap2-directory-v1.2.0-b1042.apk',
      browser_download_url:
        'https://github.com/khmowais/AP2/releases/download/v1.2.0-b1042/ap2-directory-v1.2.0-b1042.apk',
      size: 48_000_000,
    },
    {
      name: 'checksums.txt',
      browser_download_url:
        'https://github.com/khmowais/AP2/releases/download/v1.2.0-b1042/checksums.txt',
      size: 128,
    },
  ],
};

describe('parseBuildNumber', () => {
  it('reads build numbers from asset names, tags and release notes', () => {
    expect(parseBuildNumber('ap2-directory-v1.2.0-b1042.apk')).toBe(1042);
    expect(parseBuildNumber('v1.2.0-b77')).toBe(77);
    expect(parseBuildNumber('Some notes\nBuild: 901')).toBe(901);
  });

  it('returns null when no build number is present', () => {
    expect(parseBuildNumber('v1.2.0', 'notes without a build')).toBeNull();
  });
});

describe('parseVersionName', () => {
  it('reads a semantic version with or without a v prefix', () => {
    expect(parseVersionName('v1.2.3-b4')).toBe('1.2.3');
    expect(parseVersionName('AP2 2.0.1')).toBe('2.0.1');
  });

  it('returns null for names without a version', () => {
    expect(parseVersionName('nightly')).toBeNull();
  });
});

describe('compareVersions', () => {
  it('compares numeric segments', () => {
    expect(compareVersions('1.2.0', '1.1.9')).toBeGreaterThan(0);
    expect(compareVersions('1.2.0', '1.2.0')).toBe(0);
    expect(compareVersions('1.2', '1.2.1')).toBeLessThan(0);
  });
});

describe('isReleaseNewer', () => {
  const release = {
    version: '1.2.0',
    buildNumber: 1042,
    tagName: 'v1.2.0-b1042',
    title: 'v1.2.0',
    notes: '',
    pageUrl: 'https://github.com/khmowais/AP2/releases/tag/v1.2.0',
    apkUrl: null,
    apkAssets: [],
    apkSizeBytes: null,
    publishedAt: null,
  };

  it('prefers build numbers when both sides have one', () => {
    expect(isReleaseNewer(release, { version: '9.9.9', buildNumber: 1041 })).toBe(true);
    expect(isReleaseNewer(release, { version: '0.0.0', buildNumber: 1042 })).toBe(false);
  });

  it('falls back to version comparison when a build number is missing', () => {
    expect(isReleaseNewer(release, { version: '1.1.0', buildNumber: null })).toBe(true);
    expect(isReleaseNewer(release, { version: '1.2.0', buildNumber: null })).toBe(false);
  });
});

describe('parseLatestRelease', () => {
  it('maps a GitHub release into the app model', () => {
    const release = parseLatestRelease(releasePayload);
    expect(release).not.toBeNull();
    expect(release?.version).toBe('1.2.0');
    expect(release?.buildNumber).toBe(1042);
    expect(release?.apkUrl).toContain('ap2-directory-v1.2.0-b1042.apk');
    expect(release?.apkSizeBytes).toBe(48_000_000);
    expect(release?.pageUrl).toContain('github.com');
  });

  it('ignores drafts and pre-releases', () => {
    expect(parseLatestRelease({ ...releasePayload, draft: true })).toBeNull();
    expect(parseLatestRelease({ ...releasePayload, prerelease: true })).toBeNull();
  });

  it('keeps a release without an APK as page-only', () => {
    const release = parseLatestRelease({ ...releasePayload, assets: [] });
    expect(release?.apkUrl).toBeNull();
    expect(release?.version).toBe('1.2.0');
  });

  it('rejects malformed payloads and insecure asset URLs', () => {
    expect(() => parseLatestRelease({})).toThrow(ReleaseParseError);
    expect(() =>
      parseLatestRelease({
        ...releasePayload,
        assets: [
          {
            name: 'app.apk',
            browser_download_url: 'http://example.org/app.apk',
          },
        ],
      }),
    ).toThrow(ReleaseParseError);
  });
});

describe('selectApkUrl', () => {
  const release = {
    version: '1.2.0',
    buildNumber: 1010,
    tagName: 'v1.2.0-b1010',
    title: 'v1.2.0',
    notes: '',
    pageUrl: 'https://github.com/khmowais/AP2/releases/tag/v1.2.0',
    apkUrl: 'https://github.com/universal.apk',
    apkAssets: [
      {
        name: 'ap2-directory-arm64-v8a-v1.2.0-b1010.apk',
        url: 'https://github.com/arm64.apk',
        size: 20_000_000,
      },
      {
        name: 'ap2-directory-armeabi-v7a-v1.2.0-b1010.apk',
        url: 'https://github.com/arm32.apk',
        size: 19_000_000,
      },
    ],
    apkSizeBytes: 20_000_000,
    publishedAt: null,
  };

  it('prefers the arm64 APK on 64-bit devices', () => {
    expect(selectApkUrl(release, ['arm64-v8a', 'armeabi-v7a'])).toBe(
      'https://github.com/arm64.apk',
    );
  });

  it('falls back to the 32-bit APK on older devices', () => {
    expect(selectApkUrl(release, ['armeabi-v7a'])).toBe('https://github.com/arm32.apk');
  });

  it('falls back to the first APK when no ABI matches', () => {
    expect(selectApkUrl(release, ['x86_64'])).toBe('https://github.com/universal.apk');
  });
});

describe('parseStoredRelease', () => {
  it('accepts a release persisted from a previous check', () => {
    const release = parseLatestRelease(releasePayload);
    expect(parseStoredRelease(release)).toEqual(release);
  });

  it('ignores corrupt or partial stored values', () => {
    expect(parseStoredRelease(null)).toBeNull();
    expect(parseStoredRelease({ version: '1.0.0' })).toBeNull();
    expect(parseStoredRelease({ ...parseLatestRelease(releasePayload), pageUrl: 'not-a-url' })).toBeNull();
  });
});

describe('formatting helpers', () => {
  it('summarizes long release notes', () => {
    const long = 'line\n'.repeat(200);
    expect(summarizeNotes(long, 50).endsWith('…')).toBe(true);
    expect(summarizeNotes('short note')).toBe('short note');
  });

  it('formats APK sizes in megabytes', () => {
    expect(formatApkSize(48 * 1024 * 1024)).toBe('48.0 MB');
    expect(formatApkSize(null)).toBeNull();
    expect(formatApkSize(0)).toBeNull();
  });
});
