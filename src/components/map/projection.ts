import type { Coordinate } from '@/domain/types';
import type { LonLat, MapProvince } from '@/data/map/pakistan-geometry';
import type { TerrainLayer } from '@/data/map/terrain';

export type MapBounds = {
  minLongitude: number;
  maxLongitude: number;
  minLatitude: number;
  maxLatitude: number;
};

const RADIANS = Math.PI / 180;

/** Web-Mercator latitude in degree-like units, matching longitude units. */
export function mercatorY(latitude: number): number {
  const clamped = Math.max(-85, Math.min(85, latitude));
  return (Math.log(Math.tan(Math.PI / 4 + (clamped * RADIANS) / 2)) / RADIANS);
}

export type Projector = {
  project: (coordinate: Pick<Coordinate, 'latitude' | 'longitude'>) => { x: number; y: number };
  width: number;
  height: number;
};

/**
 * Fits the Pakistan bounding box into the available map area while preserving
 * aspect ratio. All geometry is projected once per viewport size and then
 * scaled/panned by the interactive layer.
 */
export function createProjector(
  width: number,
  height: number,
  bounds: MapBounds,
  padding = 18,
): Projector {
  const availableWidth = Math.max(1, width - padding * 2);
  const availableHeight = Math.max(1, height - padding * 2);

  const minY = mercatorY(bounds.minLatitude);
  const maxY = mercatorY(bounds.maxLatitude);
  const centerLongitude = (bounds.minLongitude + bounds.maxLongitude) / 2;
  const centerY = (minY + maxY) / 2;
  const spanLongitude = Math.max(0.0001, bounds.maxLongitude - bounds.minLongitude);
  const spanY = Math.max(0.0001, maxY - minY);
  const scale = Math.min(availableWidth / spanLongitude, availableHeight / spanY);

  const centerX = width / 2;
  const centerYpx = height / 2;

  return {
    width,
    height,
    project: (coordinate) => ({
      x: centerX + (coordinate.longitude - centerLongitude) * scale,
      y: centerYpx - (mercatorY(coordinate.latitude) - centerY) * scale,
    }),
  };
}

export function ringToPath(
  ring: readonly LonLat[],
  project: Projector['project'],
): string {
  if (ring.length === 0) return '';
  const commands: string[] = [];

  ring.forEach(([longitude, latitude], index) => {
    const point = project({ latitude, longitude });
    commands.push(`${index === 0 ? 'M' : 'L'}${point.x.toFixed(2)} ${point.y.toFixed(2)}`);
  });

  commands.push('Z');
  return commands.join(' ');
}

export type ProjectedBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};

/**
 * Projects a terrain layer's geographic bounds into map content coordinates.
 * The raster placement and contour transform both come from this box, so they
 * cannot drift apart when the projection or layer bounds change.
 */
export function projectTerrainBox(
  project: Projector['project'],
  layer: Pick<TerrainLayer, 'bounds'>,
): ProjectedBox {
  const northWest = project({
    latitude: layer.bounds.maxLatitude,
    longitude: layer.bounds.minLongitude,
  });
  const southEast = project({
    latitude: layer.bounds.minLatitude,
    longitude: layer.bounds.maxLongitude,
  });
  return {
    x: northWest.x,
    y: northWest.y,
    width: southEast.x - northWest.x,
    height: southEast.y - northWest.y,
  };
}

export type ProjectedProvince = {
  id: string;
  name: string;
  paths: string[];
};

export function projectProvinces(
  provinces: readonly MapProvince[],
  project: Projector['project'],
): ProjectedProvince[] {
  return provinces.map((province) => ({
    id: province.id,
    name: province.name,
    paths: province.rings.map((ring) => ringToPath(ring, project)).filter(Boolean),
  }));
}

export function projectOutline(
  rings: readonly (readonly LonLat[])[],
  project: Projector['project'],
): string[] {
  return rings.map((ring) => ringToPath(ring, project)).filter(Boolean);
}
