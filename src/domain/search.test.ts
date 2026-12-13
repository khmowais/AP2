import { describe, expect, it } from 'vitest';

import demoDatasetJson from '@/test/fixtures/dataset.json';
import {
  findExactCallsign,
  normalizeSearchText,
  searchOperators,
  searchRepeaters,
} from '@/domain/search';
import { directoryDatasetSchema, type Operator } from '@/domain/types';

const dataset = directoryDatasetSchema.parse(demoDatasetJson);
const operators = dataset.operators;
const repeaters = dataset.repeaters;

describe('normalizeSearchText', () => {
  it('uppercases, trims and collapses whitespace', () => {
    expect(normalizeSearchText('  ap2test  ')).toBe('AP2TEST');
    expect(normalizeSearchText('Demo\u00a0\u00a0Operator  One')).toBe('DEMO OPERATOR ONE');
  });

  it('strips diacritics so name searches are forgiving', () => {
    expect(normalizeSearchText('Demo  Óperator')).toBe('DEMO OPERATOR');
  });
});

describe('searchOperators', () => {
  it('returns every operator for an empty query', () => {
    expect(searchOperators(operators, '')).toHaveLength(operators.length);
    expect(searchOperators(operators, '   ')).toHaveLength(operators.length);
  });

  it('ranks exact callsign matches first', () => {
    const results = searchOperators(operators, 'ap2demo');
    expect(results[0]?.callsign).toBe('AP2DEMO');
  });

  it('finds callsigns using a prefix', () => {
    const results = searchOperators(operators, 'AP2T');
    expect(results[0]?.callsign).toBe('AP2TEST/XY4TEST');
    expect(results.every((operator) => operator.callsign.startsWith('AP2T'))).toBe(true);
  });

  it('matches slash-separated portable calls by either part', () => {
    expect(findExactCallsign(operators, 'AP2TEST')?.callsign).toBe('AP2TEST/XY4TEST');
    expect(findExactCallsign(operators, 'XY4TEST')?.callsign).toBe('AP2TEST/XY4TEST');
    expect(findExactCallsign(operators, 'ap2test/xy4test')?.callsign).toBe('AP2TEST/XY4TEST');
  });

  it('matches operator names case-insensitively', () => {
    const results = searchOperators(operators, 'demo operator three');
    expect(results[0]?.callsign).toBe('AP2DEMO');
  });

  it('matches a name like Asad Ullah Marwat', () => {
    const asad: Operator = {
      ...operators[0],
      id: 'op-asad',
      callsign: 'AP2AUM',
      name: 'Asad Ullah Marwat',
    };
    const results = searchOperators([asad], 'asad');
    expect(results[0]?.callsign).toBe('AP2AUM');
  });

  it('matches notes', () => {
    expect(searchOperators(operators, 'synthetic')).toHaveLength(operators.length);
  });

  it('matches cities and keeps all city operators', () => {
    const results = searchOperators(operators, 'lahore');
    expect(results).toHaveLength(1);
    expect(results[0]?.city).toBe('Lahore');
  });

  it('supports multi-token queries across fields', () => {
    const results = searchOperators(operators, 'operator lahore');
    expect(results).toHaveLength(1);
    expect(results[0]?.callsign).toBe('AP2DEMO');
  });

  it('returns no results for an unknown query', () => {
    expect(searchOperators(operators, 'zzzzzzzz')).toHaveLength(0);
  });
});

describe('findExactCallsign', () => {
  it('returns undefined for blank or unknown callsigns', () => {
    expect(findExactCallsign(operators, '')).toBeUndefined();
    expect(findExactCallsign(operators, 'NOTACALL')).toBeUndefined();
  });

  it('is case-insensitive and whitespace-tolerant', () => {
    expect(findExactCallsign(operators, ' ap2sea ')?.callsign).toBe('AP2SEA');
  });
});

describe('searchRepeaters', () => {
  it('returns every repeater for an empty query', () => {
    expect(searchRepeaters(repeaters, '')).toHaveLength(repeaters.length);
  });

  it('finds by callsign prefix', () => {
    expect(searchRepeaters(repeaters, 'ap2t')[0]?.callsign).toBe('AP2TEST');
  });

  it('finds by frequency fragment', () => {
    expect(searchRepeaters(repeaters, '145.7')[0]?.callsign).toBe('AP2TEST');
  });

  it('finds by band, mode and city', () => {
    expect(searchRepeaters(repeaters, '2m')).toHaveLength(1);
    expect(searchRepeaters(repeaters, 'fm')).toHaveLength(1);
    expect(searchRepeaters(repeaters, 'islamabad')).toHaveLength(1);
  });

  it('finds by input frequency, tone and notes', () => {
    expect(searchRepeaters(repeaters, '145.125')).toHaveLength(1);
    expect(searchRepeaters(repeaters, '88.5')).toHaveLength(1);
    expect(searchRepeaters(repeaters, 'synthetic')).toHaveLength(1);
  });

  it('returns no results for an unknown query', () => {
    expect(searchRepeaters(repeaters, 'zzzzzzzz')).toHaveLength(0);
  });

  it('supports multi-token queries and missing regions', () => {
    const second = {
      ...repeaters[0],
      id: 'rep-second',
      callsign: 'AP5RPT',
      city: 'Lahore',
      region: null,
      mode: 'DMR' as const,
      band: '70cm' as const,
      outputFrequencyMHz: 438.2,
    };
    const list = [repeaters[0], second];

    expect(searchRepeaters(list, 'ap5 lahore')).toHaveLength(1);
    expect(searchRepeaters(list, 'dmr 438')).toHaveLength(1);
    expect(searchRepeaters(list, 'pakistan')).toHaveLength(2);
  });
});

describe('search ranking invariants', () => {
  it('never returns an operator twice', () => {
    const results = searchOperators(operators, 'demo');
    const ids = results.map((operator) => operator.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('preserves operator objects without mutation', () => {
    const sample: Operator = operators[0];
    const before = JSON.stringify(sample);
    searchOperators(operators, 'AP2TEST');
    expect(JSON.stringify(sample)).toBe(before);
  });
});
