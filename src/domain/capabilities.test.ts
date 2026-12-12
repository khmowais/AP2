import { describe, expect, it } from 'vitest';

import {
  availableBands,
  normalizeBandToken,
  parseBandList,
  capabilitySummary,
  formatBandLabel,
  groupBands,
  operatorHasBand,
  sortBands,
} from '@/domain/capabilities';
import type { Band, Operator } from '@/domain/types';

function operator(callsign: string, capabilities: Band[]): Operator {
  return {
    id: `op-${callsign}`,
    callsign,
    name: 'Demo Operator',
    city: 'Islamabad',
    region: 'Islamabad Capital Territory',
    country: 'Pakistan',
    countryCode: 'PK',
    location: { latitude: 33.69, longitude: 73.06 },
    locationPrecision: 'city',
    capabilities,
  };
}

describe('formatBandLabel', () => {
  it('formats metric and HF bands for display', () => {
    expect(formatBandLabel('2m')).toBe('2 m');
    expect(formatBandLabel('70cm')).toBe('70 cm');
    expect(formatBandLabel('HF')).toBe('HF');
    expect(formatBandLabel('80m')).toBe('80 m');
  });
});

describe('normalizeBandToken', () => {
  it('accepts common spellings', () => {
    expect(normalizeBandToken('2m')).toBe('2m');
    expect(normalizeBandToken('2 m')).toBe('2m');
    expect(normalizeBandToken('70CM')).toBe('70cm');
    expect(normalizeBandToken('hf')).toBe('HF');
    expect(normalizeBandToken('80 M')).toBe('80m');
  });

  it('rejects unknown bands', () => {
    expect(normalizeBandToken('11m')).toBeNull();
    expect(normalizeBandToken('')).toBeNull();
  });
});

describe('parseBandList', () => {
  it('splits on pipes, semicolons and spaces', () => {
    expect(parseBandList('HF|40m;2m 70cm')).toEqual({
      bands: ['HF', '40m', '2m', '70cm'],
      unknown: [],
    });
  });

  it('reports unknown tokens', () => {
    expect(parseBandList('2m, 11m')).toEqual({ bands: ['2m'], unknown: ['11m'] });
  });

  it('handles an empty value', () => {
    expect(parseBandList('')).toEqual({ bands: [], unknown: [] });
  });
});

describe('sortBands', () => {
  it('orders bands from low HF to microwave and removes duplicates', () => {
    expect(sortBands(['70cm', 'HF', '2m', '40m', '2m'])).toEqual([
      'HF',
      '40m',
      '2m',
      '70cm',
    ]);
  });

  it('handles an empty list', () => {
    expect(sortBands([])).toEqual([]);
  });
});

describe('groupBands', () => {
  it('splits bands into HF, VHF and UHF groups', () => {
    expect(groupBands(['80m', '40m', '2m', '6m', '70cm', '23cm'])).toEqual({
      hf: ['80m', '40m'],
      vhf: ['6m', '2m'],
      uhf: ['70cm', '23cm'],
    });
  });
});

describe('capabilitySummary', () => {
  it('returns an empty string when no bands are listed', () => {
    expect(capabilitySummary([])).toBe('');
  });

  it('summarizes the first bands and counts the remainder', () => {
    expect(capabilitySummary(['40m', '2m', '70cm', '80m'])).toBe('80 m · 40 m · 2 m · +1');
  });

  it('omits the remainder when everything fits', () => {
    expect(capabilitySummary(['40m', '2m'])).toBe('40 m · 2 m');
  });

  it('respects a custom limit', () => {
    expect(capabilitySummary(['40m', '2m', '70cm'], 1)).toBe('40 m · +2');
  });
});

describe('operatorHasBand', () => {
  it('checks membership', () => {
    const sample = operator('AP2TEST', ['2m', '70cm']);
    expect(operatorHasBand(sample, '2m')).toBe(true);
    expect(operatorHasBand(sample, '80m')).toBe(false);
  });
});

describe('availableBands', () => {
  it('returns the union of bands in canonical order', () => {
    const bands = availableBands([
      operator('AP2A', ['70cm', '2m']),
      operator('AP2B', ['40m', '2m']),
      operator('AP2C', []),
    ]);
    expect(bands).toEqual(['40m', '2m', '70cm']);
  });
});
