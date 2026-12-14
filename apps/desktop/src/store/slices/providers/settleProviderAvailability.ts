import {
  limitsChipOf,
  nextAvailabilityProbeAt,
  type ProviderAvailability,
} from '@goodboy/core/providers';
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
    const resetsAt = limitsChipOf({
      providerId,
      limits: state.providerLimits?.[providerId],
      nowMs,
    }).resetsAt;
    const resetAtMs = resetsAt === null ? Number.NaN : Date.parse(resetsAt);
    next[providerId] = {
      state: availability,
      checkedAt: nowMs,
      nextCheckAt: nextAvailabilityProbeAt({
        state: availability,
        resetAtMs: Number.isNaN(resetAtMs) ? null : resetAtMs,
        nowMs,
      }),
      failure: previous?.failure ?? null,
    };
  }
  set((current) => ({
    providerAvailability: { ...current.providerAvailability, ...next },
  }));
};
