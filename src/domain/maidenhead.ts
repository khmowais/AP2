/**
 * Maidenhead locator helpers.
 *
 * A locator is useful to hams for SOTA/POTA, antenna bearings and contest
 * exchanges. Fields are 20°×10°, squares 2°×1°, subsquares 5'×2.5'.
 */
export function toMaidenhead(
  latitude: number,
  longitude: number,
  precision: 4 | 6 = 6,
): string {
  const clampedLatitude = Math.max(-90, Math.min(89.999999, latitude));
  const clampedLongitude = Math.max(-180, Math.min(179.999999, longitude));

  const adjustedLongitude = clampedLongitude + 180;
  const adjustedLatitude = clampedLatitude + 90;

  const fieldLongitude = Math.floor(adjustedLongitude / 20);
  const fieldLatitude = Math.floor(adjustedLatitude / 10);

  let locator =
    String.fromCharCode(65 + fieldLongitude) + String.fromCharCode(65 + fieldLatitude);

  const squareLongitude = Math.floor((adjustedLongitude % 20) / 2);
  const squareLatitude = Math.floor(adjustedLatitude % 10);
  locator += String(squareLongitude) + String(squareLatitude);

  if (precision === 6) {
    const subsquareLongitude = Math.floor(((adjustedLongitude % 2) * 24) / 2);
    const subsquareLatitude = Math.floor((adjustedLatitude % 1) * 24);
    locator +=
      String.fromCharCode(97 + subsquareLongitude) +
      String.fromCharCode(97 + subsquareLatitude);
  }

  return locator.toUpperCase();
}

/** Four-character square used for map labels. */
export function toMaidenheadSquare(latitude: number, longitude: number): string {
  return toMaidenhead(latitude, longitude, 4);
}
