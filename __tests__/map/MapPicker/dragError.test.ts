import { toast } from '@unif/react-native-design';
import { deferred, flush, open, origin } from './runtimeFixtures';
jest.mock('@amap/location', () => ({ getCurrentLocation: jest.fn() }));
jest.mock('@unif/react-native-design', () => ({
  ...jest.requireActual('@unif/react-native-design'),
  toast: jest.fn(),
}));

test('拖图查询失败只 Toast 原始信息，保留已选点与周边列表', async () => {
  const { session, onResult } = open({
    initialSelection: { coordinates: origin },
    onUserDragEnd: async () => {
      throw { message: '逆地理查询失败 10001' };
    },
  });
  session.controls.setCandidates({ items: [{ id: 'A', location: origin }] });
  const before = session.store.getState().scenario;
  session.events.onUserDragStart!({ nativeEvent: {} } as never);
  session.events.onUserDragEnd!({ nativeEvent: origin } as never);
  await flush();
  expect(toast).toHaveBeenCalledWith({
    position: 'top',
    message: '逆地理查询失败 10001',
  });
  expect(session.store.getState().localError).toBeNull();
  expect(session.store.getState().scenario).toBe(before);
  expect(session.store.getState().selection?.coordinates).toEqual(origin);
  expect(onResult).not.toHaveBeenCalled();
});

test('新一次拖图后旧查询失败不再显示 Toast', async () => {
  const old = deferred<void>();
  const query = jest
    .fn()
    .mockReturnValueOnce(old.promise)
    .mockResolvedValue(undefined);
  const { session } = open({ onUserDragEnd: query });
  session.events.onUserDragStart!({ nativeEvent: {} } as never);
  session.events.onUserDragEnd!({ nativeEvent: origin } as never);
  session.events.onUserDragStart!({ nativeEvent: {} } as never);
  session.events.onUserDragEnd!({ nativeEvent: origin } as never);
  old.reject(new Error('旧查询失败'));
  await flush();
  expect(toast).not.toHaveBeenCalled();
});
