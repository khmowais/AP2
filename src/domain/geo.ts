/** Small geographic helpers used by the offline map. */

export type LonLat = readonly [longitude: number, latitude: number];
export type LonLatRing = readonly LonLat[];

function pointInRing(longitude: number, latitude: number, ring: LonLatRing): boolean {
  let inside = false;
  for (let index = 0, previous = ring.length - 1; index < ring.length; previous = index, index += 1) {
    const [currentX, currentY] = ring[index];
    const [previousX, previousY] = ring[previous];
    const intersects =
      currentY > latitude !== previousY > latitude &&
      longitude < ((previousX - currentX) * (latitude - currentY)) / (previousY - currentY) + currentX;
    if (intersects) inside = !inside;
  }
  return inside;
}

/** Even-odd test across all rings, including holes. */
export function isPointInRings(
  longitude: number,
  latitude: number,
  rings: readonly LonLatRing[],
): boolean {
  let inside = false;
  for (const ring of rings) {
    if (pointInRing(longitude, latitude, ring)) inside = !inside;
  }
  return inside;
}
