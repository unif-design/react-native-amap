import type { ReverseGeocodeData } from '../geocoding';
import type { LocatedPlace, LocationObservation } from './types';

export function withReverseGeocode(
  location: LocationObservation,
  geocode: ReverseGeocodeData,
): LocatedPlace {
  const component = geocode.addressComponent;
  return {
    ...location,
    geocode,
    address: Object.fromEntries(
      Object.entries({
        formattedAddress: geocode.formattedAddress,
        country: component?.country,
        province: component?.province,
        city: component?.city,
        district: component?.district,
        cityCode: component?.cityCode,
        adCode: component?.districtCode,
        street: component?.streetNumber?.street,
        streetNumber: component?.streetNumber?.number,
      }).filter(([, value]) => value !== undefined),
    ),
  };
}
