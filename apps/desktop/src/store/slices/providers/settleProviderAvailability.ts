import type { ProviderAvailability } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import { availabilityOfProvider } from './availabilityOfProvider';
import type { GetFn, SetFn } from './types';

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly providerIds: ReadonlyArray<ProviderId>;
  readonly nowMs: number;
};

export const settleProviderAvailability = ({ set, get, providerIds, nowMs }: Params): void => {
  const state = get();
  const next: Partial<Record<ProviderId, ProviderAvailability>> = {};
  for (const providerId of providerIds) {
    const previous = state.providerAvailability[providerId];
    const availability = availabilityOfProvider({ state, providerId, nowMs });
    const isUnavailable = availability !== 'available' && availability !== 'unknown';
    next[providerId] = {
      state: availability,
      checkedAt: nowMs,
      downStreak: isUnavailable ? (previous?.downStreak ?? 0) + 1 : 0,
      failure: previous?.failure ?? null,
    };
  }
  set((current) => ({
    providerAvailability: { ...current.providerAvailability, ...next },
  }));
};
