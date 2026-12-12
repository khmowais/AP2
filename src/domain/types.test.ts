import { describe, expect, it } from 'vitest';

import {
  directoryDatasetSchema,
  operatorSchema,
  repeaterActivitySchema,
  repeaterSchema,
} from '@/domain/types';

const validOperator = {
  id: 'op-1',
  callsign: 'AP2TEST',
  name: 'Demo Operator',
  city: 'Islamabad',
  region: 'Islamabad Capital Territory',
  country: 'Pakistan',
  countryCode: 'PK',
  location: { latitude: 33.69, longitude: 73.06 },
  locationPrecision: 'city',
};

const validRepeater = {
  id: 'repeater-1',
  callsign: 'AP2TEST',
  outputFrequencyMHz: 145.725,
  tone: null,
  mode: 'FM',
  band: '2m',
  city: 'Islamabad',
  region: 'Islamabad Capital Territory',
  country: 'Pakistan',
  countryCode: 'PK',
  location: { latitude: 33.69, longitude: 73.06 },
  locationPrecision: 'city',
  status: 'reported-operational',
  verificationStatus: 'unverified',
  source: { name: 'Test', url: 'https://example.org' },
  lastCheckedAt: '2026-12-12',
};

describe('operatorSchema', () => {
  it('accepts a valid operator', () => {
    expect(operatorSchema.safeParse(validOperator).success).toBe(true);
  });

  it('rejects lowercase callsigns', () => {
    expect(operatorSchema.safeParse({ ...validOperator, callsign: 'ap2a' }).success).toBe(false);
  });

  it('rejects out-of-range coordinates', () => {
    expect(
      operatorSchema.safeParse({
        ...validOperator,
        location: { latitude: 120, longitude: 73 },
      }).success,
    ).toBe(false);
  });

  it('allows an unmapped location', () => {
    expect(
      operatorSchema.safeParse({
        ...validOperator,
        location: null,
        locationPrecision: 'none',
      }).success,
    ).toBe(true);
  });
});

describe('repeaterSchema', () => {
  it('accepts a valid repeater', () => {
    expect(repeaterSchema.safeParse(validRepeater).success).toBe(true);
  });

  it('rejects an unsupported mode', () => {
    expect(repeaterSchema.safeParse({ ...validRepeater, mode: 'AM' }).success).toBe(false);
  });

  it('rejects non-http source URLs', () => {
    expect(
      repeaterSchema.safeParse({
        ...validRepeater,
        source: { name: 'Bad', url: 'javascript:alert(1)' },
      }).success,
    ).toBe(false);
  });
});

describe('directoryDatasetSchema', () => {
  it('rejects an unsupported schema version', () => {
    const result = directoryDatasetSchema.safeParse({
      schemaVersion: 2,
      version: 'x',
      generatedAt: '2026-12-12T00:00:00.000Z',
      title: 'Test',
      sources: [],
      operators: [validOperator],
      repeaters: [],
    });
    expect(result.success).toBe(false);
  });

  it('allows an empty directory before the first import', () => {
    const result = directoryDatasetSchema.safeParse({
      schemaVersion: 1,
      version: 'empty',
      generatedAt: '1970-01-01T00:00:00.000Z',
      title: 'No data imported',
      sources: [],
      operators: [],
      repeaters: [],
    });
    expect(result.success).toBe(true);
  });
});

describe('repeaterActivitySchema', () => {
  it('accepts a valid activity payload', () => {
    const result = repeaterActivitySchema.safeParse({
      generatedAt: '2026-12-12T12:00:00.000Z',
      repeaters: [
        {
          repeaterId: 'repeater-1',
          status: 'active',
          lastHeardAt: '2026-12-12T11:59:00.000Z',
          signalDbm: -92,
        },
      ],
    });
    expect(result.success).toBe(true);
  });

  it('rejects unknown statuses and invalid signal values', () => {
    expect(
      repeaterActivitySchema.safeParse({
        generatedAt: '2026-12-12T12:00:00.000Z',
        repeaters: [{ repeaterId: 'x', status: 'on-air' }],
      }).success,
    ).toBe(false);

    expect(
      repeaterActivitySchema.safeParse({
        generatedAt: '2026-12-12T12:00:00.000Z',
        repeaters: [{ repeaterId: 'x', status: 'active', signalDbm: 12 }],
      }).success,
    ).toBe(false);
  });
});
