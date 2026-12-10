import type { LocationCoordinates } from '../location';
import type { PlaceReadView } from '../places';
import type { MapSelection } from './types';

export function selectionCoordinates(
  value: Partial<LocationCoordinates> | undefined,
): LocationCoordinates | undefined {
  if (
    !value ||
    typeof value.latitude !== 'number' ||
    !Number.isFinite(value.latitude) ||
    Math.abs(value.latitude) > 90 ||
    typeof value.longitude !== 'number' ||
    !Number.isFinite(value.longitude) ||
    Math.abs(value.longitude) > 180 ||
    (value.coordinateSystem !== undefined && value.coordinateSystem !== 'GCJ02')
  ) {
    return;
  }
  return {
    latitude: value.latitude,
    longitude: value.longitude,
    ...(value.coordinateSystem
      ? { coordinateSystem: value.coordinateSystem }
      : {}),
  };
}
export function placeSelection(
  place: PlaceReadView | undefined,
): MapSelection | undefined {
  const coordinates = selectionCoordinates(place?.location);
  if (!coordinates || !place) {
    return;
  }
  const details = { ...place };
  delete details.location;
  return { coordinates, place: details };
}
