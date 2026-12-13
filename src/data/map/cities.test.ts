import { describe, expect, it } from 'vitest';

import { MAP_CITIES } from './cities';

describe('map city labels', () => {
  it('contains unique, finite city coordinates', () => {
    expect(MAP_CITIES.length).toBeGreaterThanOrEqual(10);
    const names = new Set<string>();
    for (const city of MAP_CITIES) {
      expect(city.name.length).toBeGreaterThan(1);
      expect(Number.isFinite(city.latitude)).toBe(true);
      expect(Number.isFinite(city.longitude)).toBe(true);
      expect(city.latitude).toBeGreaterThan(20);
      expect(city.latitude).toBeLessThan(40);
      expect(city.longitude).toBeGreaterThan(60);
      expect(city.longitude).toBeLessThan(78);
      names.add(city.name);
    }
    expect(names.size).toBe(MAP_CITIES.length);
  });
});
