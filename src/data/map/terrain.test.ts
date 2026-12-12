import { describe, expect, it } from 'vitest';

import { PAKISTAN_BOUNDS } from '@/data/map/pakistan-geometry';
import { createProjector } from '@/components/map/projection';

import {
  TERRAIN_BOUNDS,
  TERRAIN_CONTOUR_INTERVAL_M,
  TERRAIN_CONTOURS,
  TERRAIN_LEGEND,
  contourIntervalForScale,
  contourLabelsForScale,
  contourLevelsForScale,
} from './terrain';

describe('terrain contour data', () => {
  it('covers Pakistan with a margin on every side', () => {
    expect(TERRAIN_BOUNDS.minLongitude).toBeLessThan(60.87);
    expect(TERRAIN_BOUNDS.maxLongitude).toBeGreaterThan(77.12);
    expect(TERRAIN_BOUNDS.minLatitude).toBeLessThan(23.8);
    expect(TERRAIN_BOUNDS.maxLatitude).toBeGreaterThan(37.08);
  });

  it('projects with the same Web Mercator aspect as the raster', () => {
    const projector = createProjector(390, 600, PAKISTAN_BOUNDS);
    const northWest = projector.project({
      latitude: TERRAIN_BOUNDS.maxLatitude,
      longitude: TERRAIN_BOUNDS.minLongitude,
    });
    const southEast = projector.project({
      latitude: TERRAIN_BOUNDS.minLatitude,
      longitude: TERRAIN_BOUNDS.maxLongitude,
    });
    expect((southEast.x - northWest.x) / (southEast.y - northWest.y)).toBeCloseTo(
      TERRAIN_CONTOURS.width / TERRAIN_CONTOURS.height,
      3,
    );
  });

  it('uses the same bounding box as the raster asset', () => {
    expect(TERRAIN_CONTOURS.bounds).toEqual(TERRAIN_BOUNDS);
    expect(TERRAIN_CONTOURS.intervalM).toBe(TERRAIN_CONTOUR_INTERVAL_M);
  });

  it('publishes an ordered set of contour levels', () => {
    const levels = TERRAIN_CONTOURS.levels.map((level) => level.m);
    expect(levels.length).toBeGreaterThanOrEqual(10);
    expect(levels).toEqual([...levels].sort((a, b) => a - b));
    expect(new Set(levels).size).toBe(levels.length);
    expect(levels[0]).toBe(TERRAIN_CONTOUR_INTERVAL_M);
    expect(Math.max(...levels)).toBeGreaterThanOrEqual(7000);
  });

  it('contains drawable paths for every level', () => {
    for (const level of TERRAIN_CONTOURS.levels) {
      expect(level.d.startsWith('M')).toBe(true);
      expect(level.d.length).toBeGreaterThan(10);
      expect(level.major).toBe(level.m % 1000 === 0);
      expect(level.index).toBe(level.m % 2000 === 0);
    }
  });

  it('keeps labels inside the normalized contour space', () => {
    for (const label of TERRAIN_CONTOURS.labels) {
      expect(label.x).toBeGreaterThanOrEqual(0);
      expect(label.x).toBeLessThanOrEqual(TERRAIN_CONTOURS.width);
      expect(label.y).toBeGreaterThanOrEqual(0);
      expect(label.y).toBeLessThanOrEqual(TERRAIN_CONTOURS.height);
      expect(TERRAIN_CONTOURS.levels.some((level) => level.m === label.m)).toBe(true);
    }
  });
});

describe('contour detail by scale', () => {
  it('uses index contours at the national overview', () => {
    expect(contourIntervalForScale(1)).toBe(2000);
    const levels = contourLevelsForScale(1);
    expect(levels.length).toBeGreaterThan(0);
    expect(levels.every((level) => level.m % 2000 === 0)).toBe(true);
  });

  it('adds 1000 m contours when zoomed in', () => {
    expect(contourIntervalForScale(2.5)).toBe(1000);
    const levels = contourLevelsForScale(2.5);
    expect(levels.some((level) => level.m === 3000)).toBe(true);
    expect(levels.some((level) => level.m === 2500)).toBe(false);
  });

  it('shows the full 500 m interval at close range', () => {
    expect(contourIntervalForScale(4)).toBe(500);
    const levels = contourLevelsForScale(4);
    expect(levels.some((level) => level.m === 2500)).toBe(true);
    expect(levels.some((level) => level.m === 250)).toBe(false);
  });

  it('adds 250 m contours at the closest range', () => {
    expect(contourIntervalForScale(7)).toBe(250);
    const levels = contourLevelsForScale(7);
    expect(levels.some((level) => level.m === 250)).toBe(true);
    expect(levels.length).toBe(TERRAIN_CONTOURS.levels.length);
  });

  it('limits labels to the active interval', () => {
    expect(contourLabelsForScale(1).every((label) => label.m % 2000 === 0)).toBe(true);
    expect(contourLabelsForScale(7).length).toBeGreaterThanOrEqual(
      contourLabelsForScale(1).length,
    );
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
