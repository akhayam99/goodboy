import {
  limitsChipOf,
  nextAvailabilityProbeAt,
  type ProviderAvailability,
} from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import { availabilityOfProvider } from './availabilityOfProvider';
import type { HealthEvent } from './providerHealth';
import type { GetFn, SetFn } from './types';

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly providerIds: ReadonlyArray<ProviderId>;
  readonly nowMs: number;
  readonly isCheck?: boolean;
};

type CameBackParams = {
  readonly events: ReadonlyArray<HealthEvent>;
  readonly sinceMs: number;
};

const cameBackSince = ({ events, sinceMs }: CameBackParams): boolean =>
  events.some(
    (event) => event.at > sinceMs && event.from === 'signed_out' && event.to === 'connected',
  );

export const settleProviderAvailability = ({
  set,
  get,
  providerIds,
  nowMs,
  isCheck = true,
}: Params): void => {
  const state = get();
  const next: Partial<Record<ProviderId, ProviderAvailability>> = {};
  for (const providerId of providerIds) {
    const held = state.providerAvailability[providerId];
    const health = state.providerHealth[providerId];
    const isSignedInAgain =
      isCheck &&
      health.standing === 'connected' &&
      held?.failure?.failure === 'authentication' &&
      health.evidence.lastProbeOutcome === 'good' &&
      health.evidence.lastProbeAt !== null &&
      health.evidence.lastProbeAt > held.failure.at &&
      (health.evidence.serverAccepted ||
        cameBackSince({ events: health.events, sinceMs: held.failure.at }));
    const previous = isSignedInAgain ? { ...held, failure: null } : held;
    const availability = availabilityOfProvider({
      state: isSignedInAgain
        ? {
            ...state,
            providerAvailability: { ...state.providerAvailability, [providerId]: previous },
          }
        : state,
      providerId,
      nowMs,
    });
    const resetsAt = limitsChipOf({
      providerId,
      limits: state.providerLimits?.[providerId],
      nowMs,
    }).resetsAt;
    const cooldownUntil = state.providerCooldowns?.[providerId];
    const ringResetMs = resetsAt === null ? Number.NaN : Date.parse(resetsAt);
    const resetAtMs =
      Number.isNaN(ringResetMs) && cooldownUntil !== undefined && cooldownUntil > nowMs
        ? cooldownUntil
        : ringResetMs;
    next[providerId] = {
      state: availability,
      checkedAt: isCheck ? nowMs : (previous?.checkedAt ?? null),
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
    providers: current.providers.map((provider) => {
      const settled = next[provider.id];
      const isSignInRefused = settled?.failure?.failure === 'authentication';
      return settled === undefined || (provider.isSignInRefused === true) === isSignInRefused
        ? provider
        : { ...provider, isSignInRefused };
    }),
  }));
};
