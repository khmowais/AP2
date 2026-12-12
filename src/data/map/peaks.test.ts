import { describe, expect, it } from 'vitest';

import { PAKISTAN_PEAKS } from '@/data/map/peaks';

describe('bundled peak data', () => {
  it('contains a useful number of named peaks', () => {
    expect(PAKISTAN_PEAKS.length).toBeGreaterThanOrEqual(100);
    expect(PAKISTAN_PEAKS.length).toBeLessThanOrEqual(200);
  });

  it('is sorted by height and includes K2', () => {
    for (let index = 1; index < PAKISTAN_PEAKS.length; index += 1) {
      expect(PAKISTAN_PEAKS[index - 1].elevationM).toBeGreaterThanOrEqual(
        PAKISTAN_PEAKS[index].elevationM,
      );
    }
    expect(PAKISTAN_PEAKS[0].name).toBe('K2');
    expect(PAKISTAN_PEAKS[0].elevationM).toBeGreaterThan(8000);
  });

  it('keeps every peak inside the Pakistan map bounds', () => {
    for (const peak of PAKISTAN_PEAKS) {
      expect(peak.latitude).toBeGreaterThan(23);
      expect(peak.latitude).toBeLessThan(38);
      expect(peak.longitude).toBeGreaterThan(60);
      expect(peak.longitude).toBeLessThan(78);
      expect(peak.elevationM).toBeGreaterThan(100);
    }
  });

  it('has unique names', () => {
    const names = new Set(PAKISTAN_PEAKS.map((peak) => peak.name));
    expect(names.size).toBe(PAKISTAN_PEAKS.length);
  });
});
