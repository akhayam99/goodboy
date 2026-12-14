import type { ProviderFailureClass } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import { settleProviderAvailability } from './settleProviderAvailability';
import type { GetFn, SetFn } from './types';

export type MarkProviderFailureParams = {
  readonly providerId: ProviderId;
  readonly failure: ProviderFailureClass;
};

type Params = { readonly set: SetFn; readonly get: GetFn };

export const markProviderFailure =
  ({ set, get }: Params) =>
  ({ providerId, failure }: MarkProviderFailureParams): void => {
    const nowMs = Date.now();
    const previous = get().providerAvailability[providerId];
    set((state) => ({
      providerAvailability: {
        ...state.providerAvailability,
        [providerId]: {
          state: previous?.state ?? 'unknown',
          checkedAt: previous?.checkedAt ?? null,
          downStreak: previous?.downStreak ?? 0,
          failure: { failure, at: nowMs },
        },
      },
    }));
    settleProviderAvailability({ set, get, providerIds: [providerId], nowMs });
  };
