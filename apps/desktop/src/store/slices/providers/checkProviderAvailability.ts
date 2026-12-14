import { createLatestOnly } from '../../runtime/state-writes/latestOnly';
import { settleProviderAvailability } from './settleProviderAvailability';
import type { GetFn, SetFn } from './types';

const CHECK_KEY = 'provider-availability';

export type CheckParams = { readonly isFresh?: boolean };

type Params = { readonly set: SetFn; readonly get: GetFn };

export const checkProviderAvailability = ({ set, get }: Params) => {
  const latest = createLatestOnly();
  return async ({ isFresh = false }: CheckParams = {}): Promise<void> => {
    await latest.run({
      key: CHECK_KEY,
      request: async () => {
        await get().refreshProviders({ isFresh });
        await get().probeProviderLimits();
        return { checkedAtMs: Date.now() };
      },
      apply: ({ checkedAtMs }) => {
        settleProviderAvailability({
          set,
          get,
          providerIds: get().providers.map((provider) => provider.id),
          nowMs: checkedAtMs,
        });
      },
    });
  };
};
