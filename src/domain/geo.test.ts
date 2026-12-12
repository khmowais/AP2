import { describe, expect, it } from 'vitest';

import { isPointInRings } from '@/domain/geo';

const square: readonly (readonly [number, number])[] = [
  [0, 0],
  [10, 0],
  [10, 10],
  [0, 10],
];

describe('isPointInRings', () => {
  it('detects points inside a ring', () => {
    expect(isPointInRings(5, 5, [square])).toBe(true);
  });

  it('rejects points outside a ring', () => {
    expect(isPointInRings(-1, 5, [square])).toBe(false);
    expect(isPointInRings(5, 11, [square])).toBe(false);
  });

  it('treats inner rings as holes', () => {
    const hole: readonly (readonly [number, number])[] = [
      [3, 3],
      [7, 3],
      [7, 7],
      [3, 7],
    ];
    expect(isPointInRings(5, 5, [square, hole])).toBe(false);
    expect(isPointInRings(1, 1, [square, hole])).toBe(true);
  });

  it('returns false for empty rings', () => {
    expect(isPointInRings(0, 0, [])).toBe(false);
  });
});
