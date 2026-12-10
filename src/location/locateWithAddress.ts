import { reverseGeocode } from '../geocoding';
import { searchAround } from '../places';
import { locate } from './locate';
import { withReverseGeocode } from './withReverseGeocode';
import type {
  LocateWithAddressInput,
  LocateWithAddressOptions,
  LocateWithAddressResult,
} from './types';

export async function locateWithAddress(
  input: LocateWithAddressInput,
  options?: LocateWithAddressOptions,
): Promise<LocateWithAddressResult> {
  const located = await locate(
    options?.signal ? { signal: options.signal } : undefined,
  );
  if (located.status === 'cancelled') return { ...located, stage: 'location' };
  if (located.status === 'failed') return { ...located, stage: 'location' };
  const geocode = await reverseGeocode(
    {
      location: located.location,
      radiusMeters: input.reverseRadiusMeters,
      includeExtensions: true,
    },
    options?.signal ? { signal: options.signal } : undefined,
  );
  if (geocode.status === 'cancelled') return { ...geocode, stage: 'places' };
  if (geocode.status === 'failed') return { ...geocode, stage: 'places' };
  const nearby = await searchAround(
    {
      center: located.location,
      keyword: '',
      radiusMeters: input.aroundRadiusMeters,
      page: input.page,
      pageSize: input.pageSize,
    },
    options,
  );
  if (nearby.status === 'cancelled') return { ...nearby, stage: 'places' };
  if (nearby.status === 'failed') return { ...nearby, stage: 'places' };
  const poi = nearby.data.items?.[0];
  return {
    status: 'success',
    location: {
      ...withReverseGeocode(located.location, geocode.data),
      ...(poi ? { poi } : {}),
    },
  };
}
