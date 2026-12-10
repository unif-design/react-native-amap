import type { LocationCoordinates } from '../location';
import type { PlaceReadView } from '../places/types';

export interface ReverseGeocodeInput {
  location: LocationCoordinates;
  radiusMeters: number;
  includeExtensions: boolean;
}

export interface PlaceBusinessArea {
  name?: string;
  location?: Partial<LocationCoordinates>;
}

export interface PlaceStreetNumber {
  street?: string;
  number?: string;
  location?: Partial<LocationCoordinates>;
  direction?: string;
  distanceMeters?: number;
}

export interface PlaceAddressComponent {
  country?: string;
  countryCode?: string;
  province?: string;
  city?: string;
  district?: string;
  township?: string;
  townshipCode?: string;
  neighborhood?: string;
  building?: string;
  cityCode?: string;
  districtCode?: string;
  streetNumber?: PlaceStreetNumber;
  businessAreas?: readonly PlaceBusinessArea[];
}

export interface PlaceRoad {
  id?: string;
  name?: string;
  location?: Partial<LocationCoordinates>;
  distanceMeters?: number;
  direction?: string;
}

export interface PlaceRoadCross {
  location?: Partial<LocationCoordinates>;
  distanceMeters?: number;
  direction?: string;
  firstRoadId?: string;
  firstRoadName?: string;
  secondRoadId?: string;
  secondRoadName?: string;
}

export interface PlaceArea {
  id?: string;
  name?: string;
  districtCode?: string;
  location?: Partial<LocationCoordinates>;
  area?: number;
}

export interface ReverseGeocodeData {
  formattedAddress?: string;
  addressComponent?: PlaceAddressComponent;
  places?: readonly PlaceReadView[];
  roads?: readonly PlaceRoad[];
  roadCrosses?: readonly PlaceRoadCross[];
  areas?: readonly PlaceArea[];
}
