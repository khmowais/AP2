import contours from '../../../assets/terrain/pakistan-contours.json';

/**
 * Terrain is generated offline by scripts/map/generate-terrain.py from public
 * Terrarium elevation tiles. The image and contours share one Web Mercator
 * bounding box, so both can be drawn with the same projection as the map.
 */
export const TERRAIN_BOUNDS = {
  minLongitude: 56,
  maxLongitude: 82,
  minLatitude: 13,
  maxLatitude: 43,
} as const;

export const TERRAIN_ATTRIBUTION =
  'Terrain: Mapzen / Tilezen · AWS Open Data';

export const TERRAIN_CONTOUR_INTERVAL_M = 250;

export type TerrainContourLevel = {
  /** Elevation in metres. */
  m: number;
  /** True for 1000 m multiples. */
  major: boolean;
  /** True for 2000 m multiples. */
  index: boolean;
  /** SVG path in the normalized contour coordinate space. */
  d: string;
};

export type TerrainContourLabel = {
  x: number;
  y: number;
  angle: number;
  m: number;
};

type TerrainContours = {
  bounds: typeof TERRAIN_BOUNDS;
  intervalM: number;
  width: number;
  height: number;
  levels: TerrainContourLevel[];
  labels: TerrainContourLabel[];
};

export const TERRAIN_CONTOURS = contours as TerrainContours;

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
  interval: number,
): TerrainContourLevel[] {
  return TERRAIN_CONTOURS.levels.filter(
    (level) => level.m >= interval && level.m % interval === 0,
  );
}

export function contourLabelsForInterval(
  interval: number,
): TerrainContourLabel[] {
  return TERRAIN_CONTOURS.labels.filter(
    (label) => label.m >= interval && label.m % interval === 0,
  );
}

export function contourLevelsForScale(
  scale: number,
): TerrainContourLevel[] {
  return contourLevelsForInterval(contourIntervalForScale(scale));
}

export function contourLabelsForScale(
  scale: number,
): TerrainContourLabel[] {
  return contourLabelsForInterval(contourIntervalForScale(scale));
}

/** Small elevation ramp used by the map legend. */
export const TERRAIN_LEGEND = [
  { label: '0', color: '#C1D3B2' },
  { label: '1k', color: '#E0C498' },
  { label: '3k', color: '#BE9269' },
  { label: '5k', color: '#957769' },
  { label: '8k', color: '#F8F8F7' },
] as const;
