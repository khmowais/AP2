import overviewContours from '../../../assets/terrain/pakistan-contours.json';
import detailContours from '../../../assets/terrain/pakistan-detail-contours.json';

/**
 * Terrain is generated offline by scripts/map/generate-terrain.py from public
 * Terrarium elevation tiles. Each layer pairs one Web Mercator raster with a
 * contour file that covers exactly the same bounds, so both are drawn with the
 * map's projection and can never drift apart visually.
 */

export type TerrainBounds = {
  minLongitude: number;
  maxLongitude: number;
  minLatitude: number;
  maxLatitude: number;
};

export type TerrainContourLevel = {
  /** Elevation in metres. */
  m: number;
  /** True for 1000 m multiples. */
  major: boolean;
  /** True for 2000 m multiples. */
  index: boolean;
  /** SVG path in the normalized contour coordinate space. */
  d: string;
  points: number;
};

export type TerrainContourLabel = {
  x: number;
  y: number;
  angle: number;
  m: number;
};

export type TerrainContours = {
  bounds: TerrainBounds;
  intervalM: number;
  width: number;
  height: number;
  levels: TerrainContourLevel[];
  labels: TerrainContourLabel[];
};

export type TerrainLayerId = 'overview' | 'detail';

export type TerrainLayer = {
  id: TerrainLayerId;
  label: string;
  bounds: TerrainBounds;
  contours: TerrainContours;
};

export const TERRAIN_OVERVIEW: TerrainLayer = {
  id: 'overview',
  label: 'Pakistan and surrounding region',
  bounds: (overviewContours as TerrainContours).bounds,
  contours: overviewContours as TerrainContours,
};

export const TERRAIN_DETAIL: TerrainLayer = {
  id: 'detail',
  label: 'Pakistan detail',
  bounds: (detailContours as TerrainContours).bounds,
  contours: detailContours as TerrainContours,
};

export const TERRAIN_LAYERS = [TERRAIN_OVERVIEW, TERRAIN_DETAIL] as const;

/** The detailed raster takes over once the viewport is small enough to need it. */
export const TERRAIN_DETAIL_MIN_SCALE = 3;

/** Backwards-compatible aliases used by tests and settings summaries. */
export const TERRAIN_BOUNDS = TERRAIN_OVERVIEW.bounds;
export const TERRAIN_CONTOURS = TERRAIN_OVERVIEW.contours;

export const TERRAIN_ATTRIBUTION =
  'Terrain: Mapzen / Tilezen · AWS Open Data';

export const TERRAIN_CONTOUR_INTERVAL_M = 250;

export type MapBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};

/** True when `inner` fits fully inside `outer` with the given tolerance. */
export function boxContains(outer: MapBox, inner: MapBox, tolerance = 0.5): boolean {
  return (
    inner.x >= outer.x - tolerance &&
    inner.y >= outer.y - tolerance &&
    inner.x + inner.width <= outer.x + outer.width + tolerance &&
    inner.y + inner.height <= outer.y + outer.height + tolerance
  );
}

/**
 * Contour detail by zoom level. At the national overview, only index
 * contours are drawn; more lines appear as the viewport zooms in and there is
 * room between them.
 */
export function contourIntervalForScale(scale: number): number {
  if (scale >= 6) return 250;
  if (scale >= 3.5) return 500;
  if (scale >= 1.8) return 1000;
  return 2000;
}

export function contourLevelsForInterval(
  contours: TerrainContours,
  interval: number,
): TerrainContourLevel[] {
  return contours.levels.filter(
    (level) => level.m >= interval && level.m % interval === 0,
  );
}

export function contourLabelsForInterval(
  contours: TerrainContours,
  interval: number,
): TerrainContourLabel[] {
  return contours.labels.filter(
    (label) => label.m >= interval && label.m % interval === 0,
  );
}

export function contourLevelsForScale(
  contours: TerrainContours,
  scale: number,
): TerrainContourLevel[] {
  return contourLevelsForInterval(contours, contourIntervalForScale(scale));
}

export function contourLabelsForScale(
  contours: TerrainContours,
  scale: number,
): TerrainContourLabel[] {
  return contourLabelsForInterval(contours, contourIntervalForScale(scale));
}

/** Small elevation ramp used by the map legend. */
export const TERRAIN_LEGEND = [
  { label: '0', color: '#C1D3B2' },
  { label: '1k', color: '#E0C498' },
  { label: '3k', color: '#BE9269' },
  { label: '5k', color: '#957769' },
  { label: '8k', color: '#F8F8F7' },
] as const;
