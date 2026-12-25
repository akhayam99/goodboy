import type { ProviderOut } from '../../../features/providers/failure/providerFailureTypes';
import { helperOutageOf } from './helperOutageOf';
import type { HelperPoolParams } from './helperPoolTypes';
import { helperProvidersOf } from './helperProvidersOf';

export const helperProvidersOutOf = ({ ...pool }: HelperPoolParams): ReadonlyArray<ProviderOut> =>
  helperProvidersOf(pool).flatMap((providerId): ReadonlyArray<ProviderOut> => {
    const out = helperOutageOf({ ...pool, providerId });
    return out === null ? [] : [out];
  });
