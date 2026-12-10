import type { PlaceQueryResult, PlaceSearchPage } from '@amap/places';
import { deferred, flush, open, origin, other } from './runtimeFixtures';
jest.mock('@amap/location', () => ({ getCurrentLocation: jest.fn() }));

test('直接采用候选数据不进入 loading，保留当前选点且不移动地图', () => {
  const { session, map, onResult } = open({
    initialSelection: { coordinates: origin },
  });
  const states: string[] = [];
  session.store.subscribe((state) => {
    states.push(state.scenario.status);
  });
  session.controls.setCandidates({ items: [{ id: 'A', location: other }] });
  expect(states).toEqual(['success']);
  expect(session.store.getState().scenario.result).toEqual({
    status: 'success',
    data: { items: [{ id: 'A', location: other }] },
  });
  expect(session.store.getState().selection?.coordinates).toEqual(origin);
  expect(map.setCenter).not.toHaveBeenCalled();
  expect(onResult).not.toHaveBeenCalled();
});

test('直接采用数据后，旧列表查询的迟到结果不覆盖它', async () => {
  const { session } = open({});
  const old = deferred<PlaceQueryResult<PlaceSearchPage>>();
  const query = session.controls.loadCandidates(() => old.promise);
  session.controls.setCandidates({ items: [{ id: 'new', location: origin }] });
  old.resolve({
    status: 'success',
    data: { items: [{ id: 'old', location: other }] },
  });
  await query;
  await flush();
  expect(session.store.getState().scenario.result).toEqual({
    status: 'success',
    data: { items: [{ id: 'new', location: origin }] },
  });
});
