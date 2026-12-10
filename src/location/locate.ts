import { getCurrentLocation } from './getCurrentLocation';
import type { LocationCallOptions } from './types';

/** 纯定位；地址由逆地理接口按坐标单独查询。 */
export function locate(options?: LocationCallOptions) {
  return getCurrentLocation({ includeAddress: false }, options);
}
