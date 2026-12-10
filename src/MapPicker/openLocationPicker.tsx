import React from 'react';
import { createStore } from 'zustand/vanilla';
import { locate } from '../location';
import type {
  LocationCoordinates,
  LocationObservation,
  LocatedPlace,
  LocationError,
} from '../location';
import { withReverseGeocode } from '../location/withReverseGeocode';
import { searchAround, searchByKeyword, getPoiById } from '../places';
import type {
  PlaceReadView,
  PlaceQueryOptions,
  PlaceQueryResult,
  PlaceSearchPage,
} from '../places';
import { reverseGeocode } from '../geocoding';
import type { ReverseGeocodeData } from '../geocoding';
import { openMapPicker } from './openMapPicker';
import type {
  MapPickerConfig,
  MapPickerControls,
  MapPickerSelectionPresentation,
  MapSelection,
} from './types';
import type {
  LocationPickerInput,
  LocationPickerOptions,
  LocationPickerResult,
} from './locationPickerTypes';
import { UnmatchedOption } from './UnmatchedOption';
import { linkMapSignals } from './linkMapSignals';
import { distanceMeters } from '../location/distanceMeters';
import { placeSelection, selectionCoordinates } from './selectionCoordinates';
export async function openLocationPicker(
  input: LocationPickerInput,
  options?: LocationPickerOptions,
): Promise<LocationPickerResult> {
  const signal = options?.signal ?? new AbortController().signal;
  const unmatchedPresentation = input.unmatchedOption;
  const extras = createStore<{ placeholder: boolean }>(() => ({
    placeholder: input.initial?.placeholderSelection === true,
  }));
  let observation: LocatedPlace | null = null;
  let searchCity: string | undefined;
  let locationFailure: LocationError = {
    reason: 'unavailable',
    message: '未取得设备定位',
  };
  let anchor = input.initial?.circleCenter;
  let circle = input.initial
    ? { center: input.initial.circleCenter, ...input.initial.circleStyle }
    : undefined;
  let actionRevision = 0;
  const openingRevision = actionRevision;
  let relocated = false;
  let ended = false;
  let selectionGeocode: ReverseGeocodeData | undefined;
  let nearbyPlaces: readonly PlaceReadView[] = [];
  const active = (controls: MapPickerControls) =>
    !ended && !signal.aborted && !controls.signal.aborted;
  function adopt(
    controls: MapPickerControls,
    selection: MapSelection,
    semantic: { placeholder: boolean },
    presentation?: MapPickerSelectionPresentation,
    geocode?: ReverseGeocodeData,
  ): boolean {
    if (!active(controls) || !controls.setSelection(selection, presentation)) {
      return false;
    }
    selectionGeocode = geocode;
    extras.setState(semantic, true);
    return true;
  }
  async function reverseGeocodeAt(
    controls: MapPickerControls,
    coordinates: LocationCoordinates,
  ) {
    const linked = linkMapSignals([signal, controls.signal]);
    try {
      const result = await reverseGeocode(
        {
          location: coordinates,
          radiusMeters: input.reverseRadiusMeters,
          includeExtensions: true,
        },
        { signal: linked.signal },
      );
      return active(controls) && result.status !== 'cancelled'
        ? result
        : undefined;
    } finally {
      linked.dispose();
    }
  }
  async function loadNearby(
    controls: MapPickerControls,
    center: LocationCoordinates,
  ) {
    let first: PlaceReadView | undefined;
    const result = await controls.loadCandidates(async (queryOptions) => {
      const page = await around(center, '', queryOptions);
      if (page.status === 'success' && !queryOptions.signal?.aborted) {
        first = page.data.items?.[0];
        nearbyPlaces = page.data.items ?? [];
      }
      return page;
    });
    return { result, first };
  }
  async function selectNearby(
    controls: MapPickerControls,
    center: LocationCoordinates,
    revision: number,
    dragGeocode?: ReverseGeocodeData,
  ) {
    if (!active(controls) || revision !== actionRevision) {
      return;
    }
    const nearby = dragGeocode
      ? await around(center, '', { signal: controls.signal }).then(
          (result) => ({
            result,
            first:
              result.status === 'success' ? result.data.items?.[0] : undefined,
          }),
        )
      : await loadNearby(controls, center);
    if (!active(controls) || revision !== actionRevision) {
      return;
    }
    if (nearby.result.status !== 'success') {
      if (dragGeocode && nearby.result.status === 'failed') {
        throw nearby.result.error;
      }
      return;
    }
    const selection = placeSelection(nearby.first);
    if (!selection) {
      return;
    }
    if (dragGeocode && nearby.first) {
      controls.setCandidates({
        ...nearby.result.data,
        items: [nearby.first, ...nearbyPlaces],
      });
    }
    // 拖图复用中心坐标的逆地理，定位默认选点按周边首笔坐标查询。
    let geocode = dragGeocode;
    if (!geocode) {
      const result = await reverseGeocodeAt(controls, selection.coordinates);
      if (!active(controls) || revision !== actionRevision || !result) {
        return;
      }
      if (result.status === 'failed') {
        throw new Error('地址查询失败');
      }
      geocode = result.data;
      searchCity = geocode.addressComponent?.city;
    }
    adopt(
      controls,
      selection,
      { placeholder: false },
      { source: 'map' },
      geocode,
    );
  }
  async function reverseGeocodeDeviceLocation(
    controls: MapPickerControls,
    location: LocationObservation,
    coordinates: LocationCoordinates,
  ) {
    const result = await reverseGeocodeAt(controls, coordinates);
    if (
      active(controls) &&
      result?.status === 'success' &&
      observation === location
    ) {
      // 设备地址只采用设备坐标的逆地理结果。
      observation = withReverseGeocode(location, result.data);
      searchCity = observation.address?.city;
    }
    return result;
  }
  function around(
    center: LocationCoordinates,
    keyword: string,
    queryOptions: PlaceQueryOptions,
  ) {
    return searchAround(
      {
        center,
        keyword,
        radiusMeters: input.aroundRadiusMeters,
        page: input.searchPage,
        pageSize: input.searchPageSize,
        ...(input.categories ? { categories: input.categories } : {}),
      },
      { ...options, signal: queryOptions.signal, ...queryOptions },
    );
  }
  async function selectPlaceholder(
    controls: MapPickerControls,
    revision = ++actionRevision,
  ) {
    try {
      const camera = await controls.getCameraPosition();
      if (!active(controls) || revision !== actionRevision) {
        return;
      }
      const coordinates = selectionCoordinates(camera.target);
      if (coordinates) {
        adopt(
          controls,
          { coordinates },
          { placeholder: true },
          unmatchedPresentation,
        );
      }
    } catch {
      /* Camera control already reports a local error; keep the actual selection. */
    }
  }
  async function preselect(
    controls: MapPickerControls,
    revision: number,
    candidates?: readonly PlaceReadView[],
  ) {
    if (
      !active(controls) ||
      revision !== actionRevision ||
      input.initial?.selection ||
      !input.preselection
    ) {
      return;
    }
    if (input.preselection.kind === 'placeholder') {
      await selectPlaceholder(controls, revision);
      return;
    }
    const target = input.preselection.id;
    let selection = placeSelection(
      candidates?.find((place) => place.id === target),
    );
    if (!selection) {
      try {
        const result = await getPoiById(target, { ...options, signal });
        if (
          !active(controls) ||
          revision !== actionRevision ||
          result.status !== 'success'
        ) {
          return;
        }
        selection = placeSelection(result.data);
      } catch {
        return;
      }
    }
    if (selection) {
      adopt(controls, selection, { placeholder: false });
    }
  }
  async function initialize(
    controls: MapPickerControls,
    center?: LocationCoordinates,
  ) {
    const revision = openingRevision;
    if (center && !input.initial && !input.preselection) {
      await selectNearby(controls, center, revision);
      return;
    }
    if (input.panel.visible && center) {
      let result: PlaceQueryResult<PlaceSearchPage> | undefined;
      try {
        result = (await loadNearby(controls, center)).result;
      } catch {
        /* Candidate lane owns its failure; explicit preselection remains independent. */
      }
      await preselect(
        controls,
        revision,
        result?.status === 'success' ? result.data.items : undefined,
      );
    } else {
      await preselect(controls, revision);
    }
  }
  const initial = input.initial;
  const config: MapPickerConfig = {
    ...(input.initial
      ? {
          initialCameraPosition: { target: input.initial.circleCenter },
          initialQueryCenter: input.initial.circleCenter,
          ...(input.initial.selection !== undefined
            ? { initialSelection: input.initial.selection }
            : {}),
          ...(input.initial.placeholderSelection
            ? { initialSelectionPresentation: unmatchedPresentation }
            : {}),
          ...(input.initial.requestInitialLocation
            ? { initialLocationRequest: { includeAddress: false } }
            : {}),
        }
      : { initialLocationRequest: { includeAddress: false } }),
    selectInitialLocation: false,
    initialDisplay: { myLocationEnabled: true, ...(circle ? { circle } : {}) },
    showCompleteButton: input.confirm.showCompleteButton,
    panel: {
      visible: input.panel.visible,
      unselectedTitle: input.panel.unselectedTitle,
      renderAdditionalOptions: (context) =>
        context.searchActive || !input.unmatchedOption ? null : (
          <UnmatchedOption
            option={input.unmatchedOption}
            store={extras}
            onSelect={() => selectPlaceholder(context.controls)}
          />
        ),
    },
    onSelectionChange() {
      actionRevision += 1;
      selectionGeocode = undefined;
      extras.setState({ placeholder: false }, true);
    },
    onUserDragStart() {
      actionRevision += 1;
    },
    ...(initial
      ? {
          async onReady(controls: MapPickerControls) {
            const initialSelection = initialize(controls, initial.circleCenter);
            if (
              !input.panel.visible ||
              !input.cityLimit ||
              initial.requestInitialLocation
            ) {
              return initialSelection;
            }
            // 预设选点保留地图中心，本次定位只提供搜索城市。
            const [result] = await Promise.all([
              locate({ signal: controls.signal }),
              initialSelection,
            ]);
            if (active(controls) && !relocated && result.status === 'success') {
              const center = selectionCoordinates(result.location);
              if (center) {
                const geocode = await reverseGeocodeAt(controls, center);
                if (
                  active(controls) &&
                  !relocated &&
                  geocode?.status === 'success'
                ) {
                  searchCity = geocode.data.addressComponent?.city;
                }
              }
            }
          },
        }
      : {}),
    async onInitialLocationResult(result, controls) {
      if (!active(controls) || relocated) {
        return;
      }
      let center: LocationCoordinates | undefined;
      if (result.status === 'success') {
        observation = result.location;
        searchCity = result.location.address?.city;
        center = selectionCoordinates(result.location);
        if (!input.initial) {
          anchor = center;
          if (center) {
            circle = {
              center,
              radius: input.actualRadiusMeters,
              strokeWidth: input.circleStrokeWidth,
            };
            controls.updateDisplay({ circle });
          }
        }
      } else if (result.status === 'failed') {
        locationFailure = result.error;
      }
      const candidates = input.initial
        ? undefined
        : initialize(controls, center);
      const useAsSelection = !input.initial && !input.preselection;
      if (result.status === 'success') {
        if (
          center &&
          !useAsSelection &&
          (input.cityLimit || input.requireLocation)
        ) {
          await reverseGeocodeDeviceLocation(controls, result.location, center);
        } else if (
          !center &&
          useAsSelection &&
          actionRevision === openingRevision &&
          result.location.coordinateSystem === 'WGS84'
        ) {
          const { latitude, longitude, coordinateSystem } = result.location;
          adopt(
            controls,
            { coordinates: { latitude, longitude, coordinateSystem } },
            {
              placeholder: false,
            },
          );
        }
      }
      await candidates;
    },
    ...(input.panel.visible
      ? {
          search: {
            debounceMs: input.debounceMs,
            canEnter: () =>
              input.textSearchMode !== 'keyword' ||
              !input.cityLimit ||
              !!searchCity,
            query: (query, queryOptions) => {
              if (input.textSearchMode === 'keyword') {
                return searchByKeyword(
                  {
                    keyword: query.keyword,
                    page: input.searchPage,
                    pageSize: input.searchPageSize,
                    ...(input.cityLimit && searchCity
                      ? { city: searchCity, cityLimit: true }
                      : {}),
                    ...(query.displayCenter
                      ? {
                          center: query.displayCenter,
                          sortByDistance: true,
                        }
                      : {}),
                  },
                  { ...options, signal: queryOptions.signal, ...queryOptions },
                );
              }
              if (!query.queryCenter) {
                return Promise.resolve({
                  status: 'failed' as const,
                  error: {
                    reason: 'invalid_input' as const,
                    message: '缺少周边查询中心',
                  },
                });
              }
              return around(query.queryCenter, query.keyword, queryOptions);
            },
            onExit: (controls) => {
              controls.restoreCandidates();
            },
          },
        }
      : {}),
    async onUserDragEnd(center, controls) {
      const revision = ++actionRevision;
      controls.exitSearch();
      const result = await reverseGeocodeAt(controls, center);
      if (!result || revision !== actionRevision) {
        return;
      }
      if (result.status === 'failed') {
        throw new Error('地址查询失败');
      }
      if (result.status === 'success') {
        await selectNearby(controls, center, revision, result.data);
      }
    },
    ...(input.relocate
      ? {
          onRequestRelocate: async (controls: MapPickerControls) => {
            const revision = ++actionRevision;
            const linked = linkMapSignals([signal, controls.signal]);
            try {
              const result = await locate({ signal: linked.signal });
              if (!active(controls) || result.status === 'cancelled') {
                return;
              }
              if (result.status === 'failed') {
                locationFailure = result.error;
                throw result.error;
              }
              observation = result.location;
              searchCity = result.location.address?.city;
              relocated = true;
              const center = selectionCoordinates(result.location);
              if (!center) {
                anchor = undefined;
                return;
              }
              anchor = center;
              if (!active(controls)) {
                return;
              }
              controls.setQueryCenter(center);
              if (circle) {
                circle = { ...circle, center };
                controls.updateDisplay({ circle });
              }
              let cameraFailed = false;
              try {
                await controls.setCenter(center);
              } catch {
                cameraFailed = true;
              }
              if (!active(controls)) {
                return;
              }
              await selectNearby(controls, center, revision);
              if (cameraFailed) {
                throw new Error('地图视野更新失败');
              }
            } finally {
              linked.dispose();
            }
          },
        }
      : {}),
    beforeConfirm(selection) {
      if (
        input.textSearchMode !== 'keyword' &&
        anchor &&
        distanceMeters(anchor, selection.coordinates) > input.actualRadiusMeters
      ) {
        return {
          canConfirm: false,
          message: `已超出规定范围 ${Math.round(
            input.actualRadiusMeters,
          )} 米，请调整后重试`,
        };
      }
      return { canConfirm: true };
    },
    ...(input.confirm.modal
      ? {
          getConfirmationOptions: (selection: Readonly<MapSelection>) => ({
            title:
              input.confirm.title +
              (input.confirm.showMarker
                ? ` ${
                    extras.getState().placeholder
                      ? input.unmatchedOption?.title
                      : selection.place?.name ||
                        `${selection.coordinates.latitude}, ${selection.coordinates.longitude}`
                  }`
                : ''),
            ...(input.confirm.content === undefined
              ? {}
              : { message: input.confirm.content }),
          }),
        }
      : {}),
  };
  try {
    const result = await openMapPicker(config, { ...options, signal });
    ended = true;
    if (result.status === 'cancelled' || signal.aborted)
      return { status: 'cancelled' };
    if (result.status === 'failed') return { ...result, stage: 'map' };
    if (input.requireLocation && !observation)
      return { status: 'failed', stage: 'location', error: locationFailure };
    const semantic = extras.getState();
    if (!semantic.placeholder && !selectionGeocode) {
      const geocode = await reverseGeocode(
        {
          location: result.selection.coordinates,
          radiusMeters: input.reverseRadiusMeters,
          includeExtensions: true,
        },
        { signal },
      );
      if (signal.aborted || geocode.status === 'cancelled') {
        return { status: 'cancelled' };
      }
      if (geocode.status === 'failed') {
        return { ...geocode, stage: 'places' };
      }
      selectionGeocode = geocode.data;
    }
    if (signal.aborted) {
      return { status: 'cancelled' };
    }
    const marker: LocatedPlace = selectionGeocode
      ? withReverseGeocode(result.selection.coordinates, selectionGeocode)
      : result.selection.coordinates;
    if (result.selection.place)
      marker.poi = {
        ...result.selection.place,
        location: result.selection.coordinates,
      };
    return {
      status: 'success',
      data: {
        locate: observation,
        marker,
        ...(semantic.placeholder ? { unmatched: true } : {}),
      },
    };
  } finally {
    ended = true;
  }
}
