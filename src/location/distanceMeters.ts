const EARTH_RADIUS_METERS = 6371000;
import type { LocationCoordinates } from './types';

export function distanceMeters(
  a: Readonly<LocationCoordinates>,
  b: Readonly<LocationCoordinates>,
): number {
  const radians = Math.PI / 180;
  const h =
    Math.sin(((b.latitude - a.latitude) * radians) / 2) ** 2 +
    Math.cos(a.latitude * radians) *
      Math.cos(b.latitude * radians) *
      Math.sin(((b.longitude - a.longitude) * radians) / 2) ** 2;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.sqrt(Math.min(1, h)));
}
