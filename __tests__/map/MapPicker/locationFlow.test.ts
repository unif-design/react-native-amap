import { openLocationPicker } from '@amap/MapPicker/openLocationPicker';
import { locateWithAddress } from '@amap/location/locateWithAddress';
import { openMapPicker } from '@amap/MapPicker/openMapPicker';
import { getCurrentLocation } from '@amap/location/getCurrentLocation';
import { searchAround, searchByKeyword, getPoiById } from '@amap/places';
import { reverseGeocode } from '@amap/geocoding';
import type {
  MapPickerConfig,
  MapPickerControls,
  MapPickerResult,
  MapSelection,
} from '@amap/MapPicker/types';
import type { LocationPickerInput } from '@amap/MapPicker/locationPickerTypes';

jest.mock('@amap/MapPicker/openMapPicker', () => ({
  openMapPicker: jest.fn(),
}));
jest.mock('@amap/location/getCurrentLocation', () => ({
  getCurrentLocation: jest.fn(),
}));
jest.mock('@amap/places', () => ({
  searchAround: jest.fn(),
  searchByKeyword: jest.fn(),
  getPoiById: jest.fn(),
}));
jest.mock('@amap/geocoding', () => ({ reverseGeocode: jest.fn() }));
const device = {
  latitude: 31,
  longitude: 121,
  timestampMs: 123,
  accuracyMeters: 5,
};
const poi = {
  id: 'first',
  name: '便利店',
  location: { latitude: 31.001, longitude: 121.001 },
};
const geocode = {
  formattedAddress: '上海市街道',
  addressComponent: { city: '上海市', township: '街道' },
  places: [{ id: 'reverse-poi' }],
};
const input: LocationPickerInput = {
  requireLocation: true,
  reverseRadiusMeters: 1000,
  circleStrokeWidth: 1.5,
  textSearchMode: 'around',
  actualRadiusMeters: 500,
  aroundRadiusMeters: 500,
  searchPage: 1,
  searchPageSize: 20,
  debounceMs: 1000,
  panel: { visible: true, unselectedTitle: '' },
  confirm: {
    showCompleteButton: true,
    modal: false,
    title: '确认选择',
    showMarker: false,
  },
  relocate: true,
};
beforeEach(() => {
  jest.clearAllMocks();
  jest
    .mocked(getCurrentLocation)
    .mockResolvedValue({ status: 'success', location: device });
  jest
    .mocked(searchAround)
    .mockResolvedValue({ status: 'success', data: { items: [poi] } });
  jest
    .mocked(searchByKeyword)
    .mockResolvedValue({ status: 'success', data: { items: [poi] } });
  jest.mocked(getPoiById).mockResolvedValue({ status: 'success', data: poi });
  jest
    .mocked(reverseGeocode)
    .mockResolvedValue({ status: 'success', data: geocode });
});
function setup(overrides: Partial<LocationPickerInput> = {}) {
  let config!: MapPickerConfig;
  let finish!: (result: MapPickerResult) => void;
  let selection: MapSelection | null = null;
  const controller = new AbortController();
  const controls: MapPickerControls = {
    signal: controller.signal,
    setCenter: jest.fn().mockResolvedValue(undefined),
    moveCamera: jest.fn().mockResolvedValue(undefined),
    setZoom: jest.fn().mockResolvedValue(undefined),
    getCameraPosition: jest
      .fn()
      .mockResolvedValue({ target: { latitude: 32, longitude: 122 } }),
    updateDisplay: jest.fn(),
    setQueryCenter: jest.fn(),
    restoreCandidates: jest.fn(),
    exitSearch: jest.fn(),
    setSelection: jest.fn((value) => {
      selection = value;
      config.onSelectionChange?.(value);
      return true;
    }),
    setCandidates: jest.fn(),
    loadCandidates: jest.fn((query) => query({ signal: controller.signal })),
  };
  jest.mocked(openMapPicker).mockImplementation((value) => {
    config = value;
    return new Promise((resolve) => {
      finish = resolve;
    });
  });
  const response = openLocationPicker({ ...input, ...overrides });
  return {
    config,
    controls,
    response,
    ready: () =>
      config.onInitialLocationResult?.(
        { status: 'success', location: device },
        controls,
      ),
    select: (value: MapSelection) => controls.setSelection(value),
    complete: () => {
      if (!selection) throw Error('missing selection');
      finish({ status: 'success', selection });
      return response;
    },
    cancel: () => finish({ status: 'cancelled' }),
  };
}
test('带地址定位复用纯定位，POI 只取周边第一笔并保留原生字段', async () => {
  const result = await locateWithAddress({
    reverseRadiusMeters: 1000,
    aroundRadiusMeters: 500,
    page: 1,
    pageSize: 20,
  });
  expect(getCurrentLocation).toHaveBeenCalledWith(
    { includeAddress: false },
    undefined,
  );
  expect(reverseGeocode).toHaveBeenCalledWith(
    { location: device, radiusMeters: 1000, includeExtensions: true },
    undefined,
  );
  expect(searchAround).toHaveBeenCalledWith(
    { center: device, keyword: '', radiusMeters: 500, page: 1, pageSize: 20 },
    undefined,
  );
  expect(result).toMatchObject({
    status: 'success',
    location: { ...device, geocode, poi, address: { city: '上海市' } },
  });
  if (result.status === 'success') {
    expect(result.location).not.toHaveProperty('poiId');
    expect(result.location).not.toHaveProperty('timestamp');
  }
});
test('首次定位选择周边第一笔，只逆地理该 POI 一次，完成复用', async () => {
  const s = setup();
  await s.ready();
  expect(s.config.initialLocationRequest).toEqual({ includeAddress: false });
  expect(s.controls.setSelection).toHaveBeenCalledWith(
    { coordinates: poi.location, place: { id: poi.id, name: poi.name } },
    { source: 'map' },
  );
  expect(reverseGeocode).toHaveBeenCalledTimes(1);
  expect(jest.mocked(reverseGeocode).mock.calls[0]?.[0].location).toEqual(
    poi.location,
  );
  await expect(s.complete()).resolves.toMatchObject({
    status: 'success',
    data: { locate: device, marker: { ...poi.location, poi, geocode } },
  });
  expect(reverseGeocode).toHaveBeenCalledTimes(1);
});
test('手选列表后只在完成时按选中坐标查逆地理', async () => {
  const s = setup();
  await s.ready();
  jest.mocked(reverseGeocode).mockClear();
  s.select({
    coordinates: { latitude: 31.002, longitude: 121.002 },
    place: { id: 'manual', name: '咖啡店' },
  });
  expect(reverseGeocode).not.toHaveBeenCalled();
  await s.complete();
  expect(reverseGeocode).toHaveBeenCalledTimes(1);
  expect(jest.mocked(reverseGeocode).mock.calls[0]?.[0].location).toEqual({
    latitude: 31.002,
    longitude: 121.002,
  });
  expect(getPoiById).not.toHaveBeenCalled();
});
test('拖图不重载周边列表，只替换顶部一条地图选点；完成不重查', async () => {
  const s = setup();
  await s.ready();
  jest.mocked(reverseGeocode).mockClear();
  const dragged = { latitude: 31.002, longitude: 121.002 };
  const next = { id: 'drag', name: '北门', location: dragged };
  jest
    .mocked(searchAround)
    .mockResolvedValueOnce({ status: 'success', data: { items: [next] } });
  await s.config.onUserDragEnd?.(dragged, s.controls);
  expect(jest.mocked(reverseGeocode).mock.calls[0]?.[0].location).toEqual(
    dragged,
  );
  expect(s.controls.loadCandidates).toHaveBeenCalledTimes(1);
  expect(s.controls.setCandidates).toHaveBeenLastCalledWith({
    items: [next, poi],
  });
  const second = { ...next, id: 'drag-next', name: '东门' };
  jest.mocked(searchAround).mockResolvedValueOnce({
    status: 'success',
    data: { items: [second] },
  });
  await s.config.onUserDragEnd?.(dragged, s.controls);
  expect(s.controls.loadCandidates).toHaveBeenCalledTimes(1);
  expect(s.controls.setCandidates).toHaveBeenLastCalledWith({
    items: [second, poi],
  });
  await expect(s.complete()).resolves.toMatchObject({
    data: { marker: { poi: second } },
  });
  expect(reverseGeocode).toHaveBeenCalledTimes(2);
});
test('重新定位复用纯定位、周边首选和逆地理流程', async () => {
  const s = setup();
  await s.ready();
  jest.mocked(reverseGeocode).mockClear();
  await s.config.onRequestRelocate?.(s.controls);
  expect(getCurrentLocation).toHaveBeenCalledWith(
    { includeAddress: false },
    expect.objectContaining({ signal: expect.anything() }),
  );
  expect(s.controls.setCenter).toHaveBeenCalledWith({
    latitude: 31,
    longitude: 121,
  });
  await s.complete();
  expect(reverseGeocode).toHaveBeenCalledTimes(1);
});
test('限定城市解析前不进入搜索，解析后才传本市', async () => {
  const s = setup({ textSearchMode: 'keyword', cityLimit: true });
  expect(s.config.search?.canEnter?.()).toBe(false);
  await s.ready();
  expect(s.config.search?.canEnter?.()).toBe(true);
  await s.config.search?.query({ keyword: '全家' }, {});
  expect(searchByKeyword).toHaveBeenCalledWith(
    expect.objectContaining({
      keyword: '全家',
      city: '上海市',
      cityLimit: true,
    }),
    expect.anything(),
  );
  s.cancel();
  await s.response;
});
test('预设 id 没在列表时查询详情，完成按选中坐标补地址', async () => {
  const s = setup({ preselection: { kind: 'place', id: 'target' } });
  await s.ready();
  expect(getPoiById).toHaveBeenCalledWith('target', expect.anything());
  await expect(s.complete()).resolves.toMatchObject({
    data: { marker: { poi } },
  });
});
test('用户手选后迟到的首次周边结果不覆盖选择', async () => {
  let resolve!: (value: Awaited<ReturnType<typeof searchAround>>) => void;
  jest.mocked(searchAround).mockReturnValueOnce(
    new Promise((yes) => {
      resolve = yes;
    }),
  );
  const s = setup();
  const ready = s.ready();
  s.select({
    coordinates: { latitude: 30, longitude: 120 },
    place: { id: 'manual' },
  });
  resolve({ status: 'success', data: { items: [poi] } });
  await ready;
  await expect(s.complete()).resolves.toMatchObject({
    data: { marker: { poi: { id: 'manual' } } },
  });
});
test('取消地图不发完成时的逆地理请求', async () => {
  const s = setup();
  s.cancel();
  await expect(s.response).resolves.toEqual({ status: 'cancelled' });
  expect(reverseGeocode).not.toHaveBeenCalled();
});

test('拖图查询等待时不进入整表加载，手选后迟到结果也不写入列表', async () => {
  const s = setup();
  await s.ready();
  let resolve!: (value: Awaited<ReturnType<typeof searchAround>>) => void;
  jest.mocked(searchAround).mockReturnValueOnce(
    new Promise((yes) => {
      resolve = yes;
    }),
  );
  const drag = s.config.onUserDragEnd?.(device, s.controls);
  await Promise.resolve();
  await Promise.resolve();
  expect(s.controls.loadCandidates).toHaveBeenCalledTimes(1);
  expect(s.controls.setCandidates).not.toHaveBeenCalled();
  s.select({ coordinates: device, place: { id: 'manual' } });
  resolve({ status: 'success', data: { items: [poi] } });
  await drag;
  expect(s.controls.setCandidates).not.toHaveBeenCalled();
  s.cancel();
  await s.response;
});

test('重新定位重建周边列表，之后拖图不带入上一次地图选点', async () => {
  const s = setup();
  await s.ready();
  const dragged = { ...poi, id: 'drag' };
  jest
    .mocked(searchAround)
    .mockResolvedValueOnce({ status: 'success', data: { items: [dragged] } });
  await s.config.onUserDragEnd?.(device, s.controls);
  const relocated = { ...poi, id: 'relocated' };
  jest
    .mocked(searchAround)
    .mockResolvedValueOnce({ status: 'success', data: { items: [relocated] } });
  await s.config.onRequestRelocate?.(s.controls);
  expect(s.controls.loadCandidates).toHaveBeenCalledTimes(2);
  const next = { ...poi, id: 'new-drag' };
  jest
    .mocked(searchAround)
    .mockResolvedValueOnce({ status: 'success', data: { items: [next] } });
  await s.config.onUserDragEnd?.(device, s.controls);
  expect(s.controls.setCandidates).toHaveBeenLastCalledWith({
    items: [next, relocated],
  });
  s.cancel();
  await s.response;
});
