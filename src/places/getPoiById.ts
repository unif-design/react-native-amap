import { queryWithPremium } from './queryWithPremium';
import { executePlaceQuery } from './executePlaceQuery';
import { convertPlace } from './convertPlaces';
import type {
  PlaceReadView,
  PlaceQueryOptions,
  PlaceQueryResult,
} from './types';
function getPoiByIdOnce(
  id: string,
  options?: PlaceQueryOptions,
): Promise<PlaceQueryResult<PlaceReadView>> {
  return executePlaceQuery(
    'getPoiById',
    typeof id === 'string' && id.length > 0,
    (sdk) => {
      if (options?.premium === undefined) return sdk.getPoiDetail(id);
      // 宿主扩展的 2.3.2 原生桥支持第二个参数，npm 原包只声明了 id。
      const getPoiDetail: (
        id: string,
        premium: boolean,
      ) => ReturnType<typeof sdk.getPoiDetail> = sdk.getPoiDetail;
      return getPoiDetail(id, options.premium);
    },
    convertPlace,
    options,
  );
}

export function getPoiById(
  value: string,
  options?: PlaceQueryOptions,
): Promise<PlaceQueryResult<PlaceReadView>> {
  return queryWithPremium(
    'getPoiById',
    () => value,
    (callOptions) => getPoiByIdOnce(value, callOptions),
    (data) => Object.keys(data).length === 0,
    options,
  );
}
