import { describe, expect, it } from 'vitest';

import {
  createProjector,
  mercatorY,
  projectOutline,
  projectProvinces,
  projectTerrainBox,
  ringToPath,
} from '@/components/map/projection';
import { PAKISTAN_BOUNDS, PAKISTAN_PROVINCES } from '@/data/map/pakistan-geometry';
import { TERRAIN_DETAIL, TERRAIN_OVERVIEW } from '@/data/map/terrain';

const BOUNDS = {
  minLatitude: 23.8,
  maxLatitude: 37.1,
  minLongitude: 60.9,
  maxLongitude: 77.2,
};

describe('mercatorY', () => {
  it('increases with latitude', () => {
    expect(mercatorY(30)).toBeGreaterThan(mercatorY(25));
  });

  it('clamps extreme latitudes instead of returning infinity', () => {
    expect(Number.isFinite(mercatorY(90))).toBe(true);
    expect(Number.isFinite(mercatorY(-90))).toBe(true);
  });
});

describe('createProjector', () => {
  const projector = createProjector(400, 400, BOUNDS, 20);

  it('projects the bounding box inside the padded viewport', () => {
    const northWest = projector.project({
      latitude: BOUNDS.maxLatitude,
      longitude: BOUNDS.minLongitude,
    });
    const southEast = projector.project({
      latitude: BOUNDS.minLatitude,
      longitude: BOUNDS.maxLongitude,
    });

    expect(northWest.x).toBeGreaterThanOrEqual(20);
    expect(northWest.y).toBeGreaterThanOrEqual(20);
    expect(southEast.x).toBeLessThanOrEqual(380.01);
    expect(southEast.y).toBeLessThanOrEqual(380.01);
  });

  it('places the centre of the bounds near the viewport centre', () => {
    const centre = projector.project({
      latitude: (BOUNDS.minLatitude + BOUNDS.maxLatitude) / 2,
      longitude: (BOUNDS.minLongitude + BOUNDS.maxLongitude) / 2,
    });
    expect(centre.x).toBeCloseTo(200, 0);
    expect(centre.y).toBeGreaterThan(190);
    expect(centre.y).toBeLessThan(210);
  });

  it('projects Islamabad to the upper-left half of the map', () => {
    const islamabad = projector.project({ latitude: 33.69, longitude: 73.06 });
    expect(islamabad.x).toBeGreaterThan(200);
    expect(islamabad.y).toBeLessThan(200);
  });
});

describe('terrain projection', () => {
  const projector = createProjector(400, 600, PAKISTAN_BOUNDS);

  it('matches each contour asset aspect ratio', () => {
    for (const layer of [TERRAIN_OVERVIEW, TERRAIN_DETAIL]) {
      const box = projectTerrainBox(projector.project, layer);
      expect(box.width / box.height).toBeCloseTo(
        layer.contours.width / layer.contours.height,
        3,
      );
    }
  });

  it('places the detailed layer inside the overview layer', () => {
    const overview = projectTerrainBox(projector.project, TERRAIN_OVERVIEW);
    const detail = projectTerrainBox(projector.project, TERRAIN_DETAIL);
    expect(detail.x).toBeGreaterThan(overview.x);
    expect(detail.y).toBeGreaterThan(overview.y);
    expect(detail.x + detail.width).toBeLessThan(overview.x + overview.width);
    expect(detail.y + detail.height).toBeLessThan(overview.y + overview.height);
  });
});

describe('path generation', () => {
  const projector = createProjector(400, 400, PAKISTAN_BOUNDS, 12);

  it('creates closed SVG paths', () => {
    const path = ringToPath(
      [
        [73, 33],
        [74, 33],
        [74, 34],
      ],
      projector.project,
    );
    expect(path.startsWith('M')).toBe(true);
    expect(path.endsWith('Z')).toBe(true);
    expect(path).toContain('L');
  });

  it('projects every province and the country outline', () => {
    const provinces = projectProvinces(PAKISTAN_PROVINCES, projector.project);
    expect(provinces.length).toBe(PAKISTAN_PROVINCES.length);
    expect(provinces.every((province) => province.paths.length > 0)).toBe(true);
  });

  it('drops empty rings', () => {
    expect(projectOutline([], projector.project)).toEqual([]);
    expect(ringToPath([], projector.project)).toBe('');
  });
});
