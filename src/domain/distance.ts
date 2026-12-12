import type { Coordinate, Operator } from '@/domain/types';

const EARTH_RADIUS_KM = 6371;
const DEGREES_TO_RADIANS = Math.PI / 180;

/** Great-circle distance in kilometres between two coordinates. */
export function haversineKm(origin: Coordinate, destination: Coordinate): number {
  const latitudeDelta = (destination.latitude - origin.latitude) * DEGREES_TO_RADIANS;
  const longitudeDelta = (destination.longitude - origin.longitude) * DEGREES_TO_RADIANS;
  const originLatitude = origin.latitude * DEGREES_TO_RADIANS;
  const destinationLatitude = destination.latitude * DEGREES_TO_RADIANS;

  const a =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.sin(longitudeDelta / 2) ** 2 * Math.cos(originLatitude) * Math.cos(destinationLatitude);

  return 2 * EARTH_RADIUS_KM * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Human-friendly distance, using metres below 1 km. */
export function formatDistanceKm(distanceKm: number): string {
  if (!Number.isFinite(distanceKm) || distanceKm < 0) return 'Unknown distance';
  if (distanceKm < 1) return '<1 km';
  if (distanceKm < 10) return `${distanceKm.toFixed(1)} km`;
  return `${Math.round(distanceKm)} km`;
}

export type OperatorWithDistance = Operator & { distanceKm: number };

/** Operators with city coordinates, sorted by distance from an origin. */
export function sortOperatorsByDistance(
  operators: readonly Operator[],
  origin: Coordinate,
): OperatorWithDistance[] {
  return operators
    .flatMap((operator) => {
      if (!operator.location) return [];
      return [{ ...operator, distanceKm: haversineKm(origin, operator.location) }];
    })
    .sort(
      (left, right) =>
        left.distanceKm - right.distanceKm || left.callsign.localeCompare(right.callsign),
    );
}

/** Operators within a radius, nearest first. */
export function operatorsWithinRadius(
  operators: readonly Operator[],
  origin: Coordinate,
  radiusKm: number,
): OperatorWithDistance[] {
  return sortOperatorsByDistance(operators, origin).filter(
    (operator) => operator.distanceKm <= radiusKm,
  );
}
