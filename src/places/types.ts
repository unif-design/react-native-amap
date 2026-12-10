import type { LocationCoordinates } from '../location';

export interface PlacePageInput {
  page: number;
  pageSize: number;
}

export interface SearchAroundInput extends PlacePageInput {
  center: LocationCoordinates;
  radiusMeters: number;
  keyword: string;
  categories?: readonly string[];
}

export interface SearchByKeywordInput extends PlacePageInput {
  keyword: string;
  city?: string;
  cityLimit?: boolean;
  categories?: readonly string[];
  center?: LocationCoordinates;
  sortByDistance?: boolean;
}

export interface PremiumPlaceQueryRecord {
  operation: 'searchAround' | 'searchByKeyword' | 'getPoiById';
  value: string;
  status: 'success' | 'failed';
}

export interface PlaceQueryOptions {
  signal?: AbortSignal;
  premium?: boolean;
  premiumOnEmpty?: boolean;
  onPremiumQuery?(
    record: PremiumPlaceQueryRecord,
    signal?: AbortSignal,
  ): Promise<void>;
}

export interface PlaceBusinessDetails {
  openTime?: string;
  openTimeToday?: string;
  rating?: string;
  cost?: string;
  parkingType?: string;
  tag?: string;
  tel?: string;
  alias?: string;
  businessArea?: string;
}

export interface PlacePhoto {
  title?: string;
  url?: string;
}

export interface PlaceIndoorDetails {
  floor?: string;
  floorName?: string;
  poiId?: string;
  hasIndoorMap?: boolean;
}

export interface PlaceReadView {
  id?: string;
  name?: string;
  address?: string;
  location?: Partial<LocationCoordinates>;
  typeCode?: string;
  typeDescription?: string;
  tel?: string;
  distanceMeters?: number;
  cityName?: string;
  cityCode?: string;
  provinceName?: string;
  districtName?: string;
  districtCode?: string;
  businessArea?: string;
  parkingType?: string;
  website?: string;
  email?: string;
  postcode?: string;
  direction?: string;
  hasIndoorMap?: boolean;
  business?: PlaceBusinessDetails;
  photos?: readonly PlacePhoto[];
  indoor?: PlaceIndoorDetails;
}

export interface PlaceSearchPage {
  items?: readonly PlaceReadView[];
  total?: number;
  page?: number;
  pageSize?: number;
  pageCount?: number;
}

export type PlaceQueryErrorReason =
  'invalid_input' | 'unsupported' | 'unavailable';

export interface PlaceQueryError {
  reason: PlaceQueryErrorReason;
  message: string;
}

export interface PlaceQuerySuccess<T> {
  status: 'success';
  data: T;
}

export interface PlaceQueryCancelled {
  status: 'cancelled';
}

export interface PlaceQueryFailed {
  status: 'failed';
  error: PlaceQueryError;
}

export type PlaceQueryResult<T> =
  PlaceQuerySuccess<T> | PlaceQueryCancelled | PlaceQueryFailed;

export type PlaceOperation =
  'searchAround' | 'searchByKeyword' | 'getPoiById' | 'reverseGeocode';
export interface PlaceInputRecord {
  [field: string]: unknown;
}
