import type { ProviderId } from '@goodboy/types';
import { settleProviderAvailability } from './settleProviderAvailability';
import type { GetFn, SetFn } from './types';

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly providerId: ProviderId;
  readonly nowMs: number;
};

export const clearProviderFailure = ({ set, get, providerId, nowMs }: Params): void => {
  const previous = get().providerAvailability?.[providerId];
  if (previous === undefined || previous.failure == null) {
    return;
  }
  set((state) => ({
    providerAvailability: {
      ...state.providerAvailability,
      [providerId]: { ...previous, failure: null },
    },
  }));
  settleProviderAvailability({ set, get, providerIds: [providerId], nowMs, isCheck: false });
};
