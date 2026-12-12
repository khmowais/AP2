import { describe, expect, it } from 'vitest';

import { clusterScreenPoints } from '@/domain/clusters';

describe('clusterScreenPoints', () => {
  it('returns one cluster per point when radius is zero', () => {
    const clusters = clusterScreenPoints(
      [
        { key: 'a', x: 0, y: 0, weight: 1 },
        { key: 'b', x: 1, y: 1, weight: 1 },
      ],
      0,
    );
    expect(clusters).toHaveLength(2);
    expect(clusters.every((cluster) => cluster.members.length === 1)).toBe(true);
  });

  it('merges points within the radius', () => {
    const clusters = clusterScreenPoints(
      [
        { key: 'a', x: 0, y: 0, weight: 1 },
        { key: 'b', x: 10, y: 0, weight: 1 },
      ],
      20,
    );
    expect(clusters).toHaveLength(1);
    expect(clusters[0].weight).toBe(2);
    expect(clusters[0].x).toBeCloseTo(5);
  });

  it('keeps distant points separate', () => {
    const clusters = clusterScreenPoints(
      [
        { key: 'a', x: 0, y: 0, weight: 1 },
        { key: 'b', x: 100, y: 0, weight: 1 },
      ],
      20,
    );
    expect(clusters).toHaveLength(2);
  });

  it('seeds clusters with heavier points and weights the centroid', () => {
    const clusters = clusterScreenPoints(
      [
        { key: 'small', x: 0, y: 0, weight: 1 },
        { key: 'large', x: 10, y: 0, weight: 9 },
      ],
      20,
    );
    expect(clusters).toHaveLength(1);
    expect(clusters[0].weight).toBe(10);
    expect(clusters[0].x).toBeCloseTo(9);
  });

  it('keeps members sorted by weight in the input but deterministic output', () => {
    const input = [
      { key: 'b', x: 2, y: 0, weight: 2 },
      { key: 'a', x: 0, y: 0, weight: 2 },
      { key: 'c', x: 50, y: 0, weight: 1 },
    ];
    const first = clusterScreenPoints(input, 10);
    const second = clusterScreenPoints([...input].reverse(), 10);
    expect(first.map((cluster) => cluster.members.map((member) => member.key))).toEqual(
      second.map((cluster) => cluster.members.map((member) => member.key)),
    );
  });
});
