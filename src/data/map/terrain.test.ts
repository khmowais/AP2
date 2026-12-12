import { describe, expect, it } from 'vitest';

import { PAKISTAN_BOUNDS } from '@/data/map/pakistan-geometry';
import { createProjector } from '@/components/map/projection';

import {
  TERRAIN_CONTOUR_INTERVAL_M,
  TERRAIN_DETAIL,
  TERRAIN_DETAIL_MIN_SCALE,
  TERRAIN_LAYERS,
  TERRAIN_LEGEND,
  TERRAIN_OVERVIEW,
  boxContains,
  contourIntervalForScale,
  contourLabelsForScale,
  contourLevelsForScale,
  type TerrainLayer,
} from './terrain';

function projectedAspect(layer: TerrainLayer): number {
  const projector = createProjector(390, 600, PAKISTAN_BOUNDS);
  const northWest = projector.project({
    latitude: layer.bounds.maxLatitude,
    longitude: layer.bounds.minLongitude,
  });
  const southEast = projector.project({
    latitude: layer.bounds.minLatitude,
    longitude: layer.bounds.maxLongitude,
  });
  return (southEast.x - northWest.x) / (southEast.y - northWest.y);
}

describe.each(TERRAIN_LAYERS)('$label terrain layer', (layer) => {
  it('publishes a valid Web Mercator contour grid', () => {
    expect(layer.bounds.minLongitude).toBeLessThan(layer.bounds.maxLongitude);
    expect(layer.bounds.minLatitude).toBeLessThan(layer.bounds.maxLatitude);
    expect(layer.contours.bounds).toEqual(layer.bounds);
    expect(layer.contours.intervalM).toBe(TERRAIN_CONTOUR_INTERVAL_M);
    expect(projectedAspect(layer)).toBeCloseTo(
      layer.contours.width / layer.contours.height,
      3,
    );
  });

  it('contains ordered, drawable contour levels', () => {
    const levels = layer.contours.levels.map((level) => level.m);
    expect(levels.length).toBeGreaterThanOrEqual(10);
    expect(levels).toEqual([...levels].sort((a, b) => a - b));
    expect(new Set(levels).size).toBe(levels.length);
    expect(levels[0]).toBe(TERRAIN_CONTOUR_INTERVAL_M);
    expect(Math.max(...levels)).toBeGreaterThanOrEqual(6500);

    for (const level of layer.contours.levels) {
      expect(level.d.startsWith('M')).toBe(true);
      expect(level.d.length).toBeGreaterThan(10);
      expect(level.major).toBe(level.m % 1000 === 0);
      expect(level.index).toBe(level.m % 2000 === 0);
    }
  });

  it('keeps labels inside the normalized contour space', () => {
    for (const label of layer.contours.labels) {
      expect(label.x).toBeGreaterThanOrEqual(0);
      expect(label.x).toBeLessThanOrEqual(layer.contours.width);
      expect(label.y).toBeGreaterThanOrEqual(0);
      expect(label.y).toBeLessThanOrEqual(layer.contours.height);
      expect(layer.contours.levels.some((level) => level.m === label.m)).toBe(true);
    }
  });
});

describe('terrain layer coverage', () => {
  it('covers Pakistan with a margin in the overview layer', () => {
    expect(TERRAIN_OVERVIEW.bounds.minLongitude).toBeLessThan(60.87);
    expect(TERRAIN_OVERVIEW.bounds.maxLongitude).toBeGreaterThan(77.12);
    expect(TERRAIN_OVERVIEW.bounds.minLatitude).toBeLessThan(23.8);
    expect(TERRAIN_OVERVIEW.bounds.maxLatitude).toBeGreaterThan(37.08);
  });

  it('keeps the detailed layer inside the overview layer', () => {
    expect(TERRAIN_DETAIL.bounds.minLongitude).toBeGreaterThanOrEqual(
      TERRAIN_OVERVIEW.bounds.minLongitude,
    );
    expect(TERRAIN_DETAIL.bounds.maxLongitude).toBeLessThanOrEqual(
      TERRAIN_OVERVIEW.bounds.maxLongitude,
    );
    expect(TERRAIN_DETAIL.bounds.minLatitude).toBeGreaterThanOrEqual(
      TERRAIN_OVERVIEW.bounds.minLatitude,
    );
    expect(TERRAIN_DETAIL.bounds.maxLatitude).toBeLessThanOrEqual(
      TERRAIN_OVERVIEW.bounds.maxLatitude,
    );
  });

  it('has more contour detail in the detailed layer', () => {
    const points = (layer: TerrainLayer) =>
      layer.contours.levels.reduce((sum, level) => sum + level.points, 0);
    expect(points(TERRAIN_DETAIL)).toBeGreaterThan(points(TERRAIN_OVERVIEW));
    expect(TERRAIN_DETAIL_MIN_SCALE).toBeGreaterThan(1);
  });
});

describe('contour detail by scale', () => {
  it('uses index contours at the national overview', () => {
    expect(contourIntervalForScale(1)).toBe(2000);
    const levels = contourLevelsForScale(TERRAIN_OVERVIEW.contours, 1);
    expect(levels.length).toBeGreaterThan(0);
    expect(levels.every((level) => level.m % 2000 === 0)).toBe(true);
  });

  it('adds 1000 m contours when zoomed in', () => {
    expect(contourIntervalForScale(2.5)).toBe(1000);
    const levels = contourLevelsForScale(TERRAIN_OVERVIEW.contours, 2.5);
    expect(levels.some((level) => level.m === 3000)).toBe(true);
    expect(levels.some((level) => level.m === 2500)).toBe(false);
  });

  it('shows intermediate intervals at close range', () => {
    expect(contourIntervalForScale(4)).toBe(500);
    const levels = contourLevelsForScale(TERRAIN_OVERVIEW.contours, 4);
    expect(levels.some((level) => level.m === 2500)).toBe(true);
    expect(levels.some((level) => level.m === 250)).toBe(false);
  });

  it('adds 250 m contours at the closest range', () => {
    expect(contourIntervalForScale(7)).toBe(250);
    const levels = contourLevelsForScale(TERRAIN_OVERVIEW.contours, 7);
    expect(levels.some((level) => level.m === 250)).toBe(true);
    expect(levels.length).toBe(TERRAIN_OVERVIEW.contours.levels.length);
  });

  it('limits labels to the active interval', () => {
    expect(
      contourLabelsForScale(TERRAIN_OVERVIEW.contours, 1).every(
        (label) => label.m % 2000 === 0,
      ),
    ).toBe(true);
    expect(contourLabelsForScale(TERRAIN_OVERVIEW.contours, 7).length).toBeGreaterThanOrEqual(
      contourLabelsForScale(TERRAIN_OVERVIEW.contours, 1).length,
    );
  });
});

describe('boxContains', () => {
  const outer = { x: 0, y: 0, width: 100, height: 100 };

  it('accepts fully covered boxes', () => {
    expect(boxContains(outer, { x: 10, y: 10, width: 50, height: 50 })).toBe(true);
    expect(boxContains(outer, outer)).toBe(true);
  });

  it('rejects boxes that cross an edge', () => {
    expect(boxContains(outer, { x: -1, y: 10, width: 50, height: 50 })).toBe(false);
    expect(boxContains(outer, { x: 10, y: 60, width: 50, height: 50 })).toBe(false);
  });
});

describe('terrain legend', () => {
  it('is ordered from lowlands to high peaks', () => {
    expect(TERRAIN_LEGEND.length).toBeGreaterThanOrEqual(4);
    expect(TERRAIN_LEGEND[0].label).toBe('0');
    expect(TERRAIN_LEGEND.at(-1)?.label).toBe('8k');
    for (const stop of TERRAIN_LEGEND) {
      expect(stop.color).toMatch(/^#[0-9A-F]{6}$/i);
    }
  });
});
