import { describe, expect, it } from 'vitest';

import demoDatasetJson from '@/test/fixtures/dataset.json';
import { regionFocusTarget, resolveLocationFocus } from '@/domain/map-focus';
import { directoryDatasetSchema } from '@/domain/types';

const dataset = directoryDatasetSchema.parse(demoDatasetJson);
const operators = dataset.operators;
const repeaters = dataset.repeaters;

describe('map focus', () => {
  it('centres a region on its mapped records', () => {
    const target = regionFocusTarget('Punjab', operators, repeaters);
    expect(target?.label).toBe('Punjab');
    expect(target?.scale).toBe(2.2);
    expect(target?.coordinate.latitude).toBeCloseTo(32.5786, 3);
    expect(target?.coordinate.longitude).toBeCloseTo(73.684, 3);
  });

  it('uses the record city for a city search', () => {
    const target = resolveLocationFocus('Lahore', 'all', operators, repeaters);
    expect(target?.label).toBe('Lahore');
    expect(target?.scale).toBe(4.5);
    expect(target?.coordinate.latitude).toBeCloseTo(31.5657, 3);
  });

  it('resolves a region typed into the search field', () => {
    const target = resolveLocationFocus('Punjab', 'all', operators, repeaters);
    expect(target?.label).toBe('Punjab');
    expect(target?.scale).toBe(2.2);
  });

  it('lets an active region filter win over the query', () => {
    const target = resolveLocationFocus('Lahore', 'Sindh', operators, repeaters);
    expect(target?.label).toBe('Sindh');
  });

  it('does not move the map for an operator name', () => {
    expect(resolveLocationFocus('Demo', 'all', operators, repeaters)).toBeNull();
    expect(resolveLocationFocus('AP2AUM', 'all', operators, repeaters)).toBeNull();
  });

  it('finds cities that only exist in the directory', () => {
    const target = resolveLocationFocus('Oslo', 'all', operators, repeaters);
    expect(target?.label).toBe('Oslo');
  });

  it('ignores overseas and unknown regions', () => {
    expect(regionFocusTarget('Overseas', operators, repeaters)).toBeNull();
    expect(regionFocusTarget('Unknown Province', operators, repeaters)).toBeNull();
  });
});
