import type {
  PlaceQueryOptions,
  PlaceQueryResult,
  PremiumPlaceQueryRecord,
} from './types';

export async function queryWithPremium<T>(
  operation: PremiumPlaceQueryRecord['operation'],
  value: () => string,
  query: (options?: PlaceQueryOptions) => Promise<PlaceQueryResult<T>>,
  empty: (data: T) => boolean,
  options?: PlaceQueryOptions,
): Promise<PlaceQueryResult<T>> {
  const ordinary = await query(options);
  if (
    !options?.premiumOnEmpty ||
    options.premium === true ||
    ordinary.status !== 'success' ||
    !empty(ordinary.data)
  )
    return ordinary;
  if (options.signal?.aborted) return { status: 'cancelled' };
  const premium = await query({ ...options, premium: true }).catch(() => null);
  if (options.signal?.aborted || premium?.status === 'cancelled')
    return { status: 'cancelled' };
  const succeeded = premium?.status === 'success';
  options
    .onPremiumQuery?.(
      { operation, value: value(), status: succeeded ? 'success' : 'failed' },
      options.signal,
    )
    .catch(() => undefined);
  return succeeded ? premium : ordinary;
}
