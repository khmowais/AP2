import { describe, expect, it } from 'vitest';

import demoDatasetJson from '@/data/dataset.demo.json';
import { directoryDatasetSchema } from '@/domain/types';

const dataset = directoryDatasetSchema.parse(demoDatasetJson);

describe('synthetic demo dataset contract', () => {
  it('is clearly labelled as synthetic and contains no real operator records', () => {
    expect(dataset.title).toMatch(/demo/i);
    expect(dataset.version).toBe('demo-1');
    expect(dataset.operators.every((operator) => operator.notes?.includes('Synthetic'))).toBe(true);
    expect(dataset.repeaters.every((repeater) => repeater.notes?.includes('Synthetic'))).toBe(
      true,
    );
  });

  it('contains unique operators and repeaters', () => {
    expect(dataset.operators).toHaveLength(5);
    expect(new Set(dataset.operators.map((operator) => operator.id)).size).toBe(5);
    expect(new Set(dataset.operators.map((operator) => operator.callsign)).size).toBe(5);
    expect(new Set(dataset.repeaters.map((repeater) => repeater.id)).size).toBe(
      dataset.repeaters.length,
    );
  });

  it('covers Pakistan and one overseas member', () => {
    const pakistan = dataset.operators.filter((operator) => operator.countryCode === 'PK');
    const overseas = dataset.operators.filter((operator) => operator.countryCode !== 'PK');

    expect(pakistan).toHaveLength(4);
    expect(overseas).toHaveLength(1);
    expect(overseas[0]?.countryCode).toBe('NO');
  });

  it('maps every demo operator to a city-level coordinate', () => {
    for (const operator of dataset.operators) {
      expect(operator.location, operator.callsign).not.toBeNull();
      expect(operator.locationPrecision).toBe('city');
      expect(operator.location?.latitude).toBeGreaterThanOrEqual(-90);
      expect(operator.location?.latitude).toBeLessThanOrEqual(90);
      expect(operator.location?.longitude).toBeGreaterThanOrEqual(-180);
      expect(operator.location?.longitude).toBeLessThanOrEqual(180);
    }
  });

  it('ships a repeater with source and honest verification state', () => {
    const repeater = dataset.repeaters[0];
    expect(repeater).toBeDefined();
    expect(repeater?.countryCode).toBe('PK');
    expect(repeater?.source.url).toMatch(/^https:\/\//);
    expect(repeater?.source.retrievedAt).toBeTruthy();
    expect(repeater?.verificationStatus).toBe('unverified');
    expect(repeater?.locationPrecision).not.toBe('exact');
  });

  it('carries contact and capability details on the demo operators', () => {
    const withPhone = dataset.operators.filter((operator) => operator.phone);
    expect(withPhone).toHaveLength(4);
    expect(withPhone.every((operator) => operator.phone?.startsWith('+'))).toBe(true);
    expect(dataset.operators.every((operator) => operator.capabilities.length > 0)).toBe(true);

    const overseas = dataset.operators.find((operator) => operator.countryCode === 'NO');
    expect(overseas?.phone).toBe('+47 400 00000');
    expect(overseas?.capabilities).toContain('40m');
  });

  it('records synthetic sources and retrieval dates', () => {
    expect(dataset.sources.length).toBeGreaterThan(0);
    expect(dataset.sources.every((source) => source.license === 'Synthetic demo data')).toBe(true);
    expect(
      dataset.sources.every((source) => !Number.isNaN(Date.parse(source.retrievedAt ?? ''))),
    ).toBe(true);
  });

  it('does not claim PARS verification for the demo repeater', () => {
    expect(dataset.repeaters.every((repeater) => repeater.verificationStatus !== 'pars-verified')).toBe(
      true,
    );
  });
});
