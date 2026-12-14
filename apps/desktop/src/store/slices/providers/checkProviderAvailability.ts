import { createLatestOnly } from '../../runtime/state-writes/latestOnly';
import { settleProviderAvailability } from './settleProviderAvailability';
import type { GetFn, SetFn } from './types';

const CHECK_KEY = 'provider-availability';

type Params = { readonly set: SetFn; readonly get: GetFn };

export const checkProviderAvailability = ({ set, get }: Params) => {
  const latest = createLatestOnly();
  return async (): Promise<void> => {
    await latest.run({
      key: CHECK_KEY,
      request: async () => {
        await get().refreshProviders();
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
