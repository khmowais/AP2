import { describe, expect, it } from 'vitest';

import { toMaidenhead } from '@/domain/maidenhead';

describe('toMaidenhead', () => {
  it('formats six-character locators', () => {
    expect(toMaidenhead(33.6938, 73.0652)).toBe('MM63MQ');
    expect(toMaidenhead(0, 0)).toBe('JJ00AA');
  });

  it('clamps coordinates at the poles and antimeridian', () => {
    expect(toMaidenhead(90, 180)).toBe('RR99XX');
    expect(toMaidenhead(-90, -180)).toBe('AA00AA');
  });

  it('moves east and north as expected', () => {
    const west = toMaidenhead(30, 70);
    const east = toMaidenhead(30, 72.5);
    expect(east > west).toBe(true);
  });
});
