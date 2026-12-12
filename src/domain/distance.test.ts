import { describe, expect, it } from 'vitest';

import demoDatasetJson from '@/test/fixtures/dataset.json';
import {
  formatDistanceKm,
  haversineKm,
  operatorsWithinRadius,
  sortOperatorsByDistance,
} from '@/domain/distance';
import { directoryDatasetSchema } from '@/domain/types';

const operators = directoryDatasetSchema.parse(demoDatasetJson).operators;

const ISLAMABAD = { latitude: 33.6938, longitude: 73.0652 };
const RAWALPINDI = { latitude: 33.5915, longitude: 73.0537 };

describe('haversineKm', () => {
  it('is zero for identical points', () => {
    expect(haversineKm(ISLAMABAD, ISLAMABAD)).toBe(0);
  });

  it('calculates the Islamabad–Rawalpindi distance within a plausible range', () => {
    const distance = haversineKm(ISLAMABAD, RAWALPINDI);
    expect(distance).toBeGreaterThan(10);
    expect(distance).toBeLessThan(16);
  });

  it('is symmetric', () => {
    expect(haversineKm(ISLAMABAD, RAWALPINDI)).toBeCloseTo(
      haversineKm(RAWALPINDI, ISLAMABAD),
      10,
    );
  });

  it('handles antimeridian-adjacent coordinates without NaN', () => {
    const distance = haversineKm(
      { latitude: 0, longitude: 179.9 },
      { latitude: 0, longitude: -179.9 },
    );
    expect(Number.isFinite(distance)).toBe(true);
    expect(distance).toBeGreaterThan(0);
  });
});

describe('formatDistanceKm', () => {
  it('avoids false precision for sub-kilometre distances', () => {
    expect(formatDistanceKm(0.0123)).toBe('<1 km');
    expect(formatDistanceKm(0.4)).toBe('<1 km');
  });

  it('formats short distances with one decimal', () => {
    expect(formatDistanceKm(2.34)).toBe('2.3 km');
  });

  it('rounds longer distances', () => {
    expect(formatDistanceKm(12.6)).toBe('13 km');
  });

  it('handles invalid values', () => {
    expect(formatDistanceKm(Number.NaN)).toBe('Unknown distance');
    expect(formatDistanceKm(-1)).toBe('Unknown distance');
  });
});

describe('sortOperatorsByDistance', () => {
  it('omits operators without coordinates', () => {
    const withUnmapped = [
      ...operators,
      {
        ...operators[0],
        id: 'op-unmapped',
        callsign: 'AP2NONE',
        location: null,
        locationPrecision: 'none' as const,
      },
    ];
    const sorted = sortOperatorsByDistance(withUnmapped, RAWALPINDI);
    expect(sorted).toHaveLength(operators.length);
    expect(sorted.every((operator) => operator.location !== null)).toBe(true);
  });

  it('returns nearest first with stable callsign ordering', () => {
    const sorted = sortOperatorsByDistance(operators, RAWALPINDI);
    for (let index = 1; index < sorted.length; index += 1) {
      expect(sorted[index - 1].distanceKm).toBeLessThanOrEqual(sorted[index].distanceKm);
    }
    expect(sorted[0].city).toBe('Rawalpindi');
  });

  it('applies a radius filter', () => {
    const nearby = operatorsWithinRadius(operators, ISLAMABAD, 20);
    expect(nearby).toHaveLength(2);
    expect(nearby.every((operator) => operator.distanceKm <= 20)).toBe(true);
  });
});
