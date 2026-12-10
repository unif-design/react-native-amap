import type {
  LocatedPlace,
  LocationCoordinates,
  LocationCallOptions,
  LocationError,
} from '../location';
import type { PlaceQueryOptions, PlaceQueryError } from '../places';
import type { MapSelection, MapPickerError } from './types';
export interface LocationPickerPanelInput {
  visible: boolean;
  unselectedTitle: string;
}
export interface LocationPickerConfirmInput {
  showCompleteButton: boolean;
  modal: boolean;
  title: string;
  content?: string;
  showMarker: boolean;
}
export interface LocationPlacePreselection {
  kind: 'place';
  id: string;
}
export interface LocationPlaceholderPreselection {
  kind: 'placeholder';
}
export type LocationPickerPreselection =
  LocationPlacePreselection | LocationPlaceholderPreselection;
export interface LocationCircleStyle {
  radius: number;
  strokeWidth: number;
}
export interface LocationPickerInitialInput {
  circleCenter: LocationCoordinates;
  circleStyle: LocationCircleStyle;
  selection?: MapSelection;
  placeholderSelection?: boolean;
  requestInitialLocation?: boolean;
}
export interface LocationPickerInput {
  requireLocation: boolean;
  reverseRadiusMeters: number;
  circleStrokeWidth: number;
  unmatchedOption?: {
    title: string;
    address: string;
    accessibilityHint?: string;
  };
  textSearchMode: 'around' | 'keyword';
  cityLimit?: true;
  actualRadiusMeters: number;
  aroundRadiusMeters: number;
  categories?: readonly string[];
  searchPage: number;
  searchPageSize: number;
  debounceMs: number;
  panel: LocationPickerPanelInput;
  confirm: LocationPickerConfirmInput;
  relocate: boolean;
  preselection?: LocationPickerPreselection;
  initial?: LocationPickerInitialInput;
}

export interface LocationPickerOptions
  extends LocationCallOptions, PlaceQueryOptions {}
export interface LocationPickerData {
  locate: LocatedPlace | null;
  marker: LocatedPlace;
  unmatched?: true;
}
export type LocationPickerResult =
  | { status: 'success'; data: LocationPickerData }
  | { status: 'cancelled' }
  | {
      status: 'failed';
      stage: 'location' | 'places' | 'map';
      error: LocationError | PlaceQueryError | MapPickerError;
    };
