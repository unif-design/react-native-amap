import { record, omitUndefined } from '../places/preparePlaceQuery';
import {
  text,
  number,
  distance,
  nested,
  list,
  coordinates,
  convertPlace,
} from '../places/convertPlaces';
import type {
  PlaceAddressComponent,
  PlaceBusinessArea,
  PlaceStreetNumber,
  PlaceRoad,
  PlaceRoadCross,
  PlaceArea,
  ReverseGeocodeData,
} from './types';

function businessArea(value: unknown): PlaceBusinessArea {
  const source = record(value);
  return omitUndefined({
    name: text(source.name),
    location: nested(source.location, coordinates),
  });
}
function streetNumber(value: unknown): PlaceStreetNumber {
  const source = record(value);
  return omitUndefined({
    street: text(source.street),
    number: text(source.number),
    location: nested(source.location, coordinates),
    direction: text(source.direction),
    distanceMeters: distance(source.distance),
  });
}
function addressComponent(value: unknown): PlaceAddressComponent {
  const source = record(value);
  return omitUndefined({
    country: text(source.country),
    countryCode: text(source.countryCode),
    province: text(source.province),
    city: text(source.city),
    district: text(source.district),
    township: text(source.township),
    townshipCode: text(source.towncode),
    neighborhood: text(source.neighborhood),
    building: text(source.building),
    cityCode: text(source.cityCode),
    districtCode: text(source.adCode),
    streetNumber: nested(source.streetNumber, streetNumber),
    businessAreas: list(source.businessAreas, businessArea),
  });
}
function road(value: unknown): PlaceRoad {
  const source = record(value);
  return omitUndefined({
    id: text(source.id),
    name: text(source.name),
    location: nested(source.location, coordinates),
    distanceMeters: distance(source.distance),
    direction: text(source.direction),
  });
}
function roadCross(value: unknown): PlaceRoadCross {
  const source = record(value);
  return omitUndefined({
    location: nested(source.location, coordinates),
    distanceMeters: distance(source.distance),
    direction: text(source.direction),
    firstRoadId: text(source.firstId),
    firstRoadName: text(source.firstName),
    secondRoadId: text(source.secondId),
    secondRoadName: text(source.secondName),
  });
}
function area(value: unknown): PlaceArea {
  const source = record(value);
  return omitUndefined({
    id: text(source.id),
    name: text(source.name),
    districtCode: text(source.adCode),
    location: nested(source.location, coordinates),
    area: number(source.area),
  });
}
export function convertReverseGeocode(
  value: unknown,
  includeExtensions: boolean,
): ReverseGeocodeData {
  const source = record(value);
  const base = omitUndefined({
    formattedAddress: text(source.formattedAddress),
    addressComponent: nested(source.addressComponent, addressComponent),
  });
  return includeExtensions
    ? omitUndefined({
        ...base,
        places: list(source.pois, convertPlace),
        roads: list(source.roads, road),
        roadCrosses: list(source.roadCrosses, roadCross),
        areas: list(source.aois, area),
      })
    : base;
}
