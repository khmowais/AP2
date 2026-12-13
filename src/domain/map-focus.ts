import { MAP_CITIES } from '@/data/map/cities';
import { normalizeSearchText } from '@/domain/search';
import type { Coordinate, Operator, Repeater } from '@/domain/types';

export type MapFocusTarget = {
  coordinate: Coordinate;
  label: string;
  /** Optional zoom level; regions use a wider view than cities. */
  scale?: number;
};

const REGION_CENTROIDS: Record<string, Coordinate> = {
  Punjab: { latitude: 31.17, longitude: 72.71 },
  Sindh: { latitude: 25.89, longitude: 68.53 },
  'Khyber Pakhtunkhwa': { latitude: 34.0, longitude: 72.0 },
  Balochistan: { latitude: 28.49, longitude: 65.7 },
  'Gilgit-Baltistan': { latitude: 35.5, longitude: 74.5 },
  'Azad Kashmir': { latitude: 33.8, longitude: 73.8 },
  'Islamabad Capital Territory': { latitude: 33.6844, longitude: 73.0479 },
};

type LocatedRecord = (Operator | Repeater) & { location: Coordinate };

function centroid(coordinates: readonly Coordinate[]): Coordinate | null {
  if (coordinates.length === 0) return null;
  const total = coordinates.reduce(
    (sum, coordinate) => ({
      latitude: sum.latitude + coordinate.latitude,
      longitude: sum.longitude + coordinate.longitude,
    }),
    { latitude: 0, longitude: 0 },
  );
  return {
    latitude: total.latitude / coordinates.length,
    longitude: total.longitude / coordinates.length,
  };
}

function locatedRecords(
  operators: readonly Operator[],
  repeaters: readonly Repeater[],
): LocatedRecord[] {
  return [...operators, ...repeaters].filter(
    (record): record is LocatedRecord => record.location !== null,
  );
}

function regionCentroid(
  region: string,
  operators: readonly Operator[],
  repeaters: readonly Repeater[],
): Coordinate | null {
  const coordinates = locatedRecords(operators, repeaters)
    .filter((record) => record.countryCode === 'PK' && record.region === region)
    .map((record) => record.location);

  return centroid(coordinates) ?? REGION_CENTROIDS[region] ?? null;
}

/** Focus target for a selected region filter. */
export function regionFocusTarget(
  region: string,
  operators: readonly Operator[],
  repeaters: readonly Repeater[],
): MapFocusTarget | null {
  if (region === 'all' || region === 'Overseas') return null;
  const coordinate = regionCentroid(region, operators, repeaters);
  return coordinate ? { coordinate, label: region, scale: 2.2 } : null;
}

function matchName(candidates: readonly string[], query: string): string | null {
  const normalizedQuery = normalizeSearchText(query);
  if (normalizedQuery.length < 2) return null;

  return (
    candidates.find((candidate) => normalizeSearchText(candidate) === normalizedQuery) ??
    candidates.find((candidate) => normalizeSearchText(candidate).startsWith(normalizedQuery)) ??
    candidates.find((candidate) => normalizedQuery.startsWith(normalizeSearchText(candidate))) ??
    null
  );
}

/**
 * Resolves a typed location (city or region) to a map target. Operator names
 * and callsigns deliberately return null; they should not move the map.
 */
export function resolveLocationFocus(
  query: string,
  regionFilter: string,
  operators: readonly Operator[],
  repeaters: readonly Repeater[],
): MapFocusTarget | null {
  if (regionFilter !== 'all') {
    return regionFocusTarget(regionFilter, operators, repeaters);
  }

  const records = locatedRecords(operators, repeaters);
  const cityCoordinates = new Map<string, Coordinate>();
  for (const city of MAP_CITIES) {
    cityCoordinates.set(city.name, {
      latitude: city.latitude,
      longitude: city.longitude,
    });
  }
  for (const record of records) {
    cityCoordinates.set(record.city, record.location);
  }

  const cityName = matchName([...cityCoordinates.keys()], query);
  if (cityName) {
    return {
      coordinate: cityCoordinates.get(cityName) as Coordinate,
      label: cityName,
      scale: 4.5,
    };
  }

  const regionNames = new Set<string>(Object.keys(REGION_CENTROIDS));
  for (const record of [...operators, ...repeaters]) {
    if (record.region) regionNames.add(record.region);
  }

  const regionName = matchName([...regionNames], query);
  if (regionName) {
    return regionFocusTarget(regionName, operators, repeaters);
  }

  return null;
}
