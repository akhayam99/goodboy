import {
  providerAvailabilityOf,
  providersAtLimit,
  type ProviderAvailabilityState,
} from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import type { AppStore } from '../../store';

type Params = {
  readonly state: Pick<
    AppStore,
    'providerHealth' | 'providerLimits' | 'providerStrikes' | 'providerAvailability'
  >;
  readonly providerId: ProviderId;
  readonly nowMs: number;
};

export const availabilityOfProvider = ({
  state,
  providerId,
  nowMs,
}: Params): ProviderAvailabilityState => {
  const health = state.providerHealth[providerId];
  return providerAvailabilityOf({
    standing: health.standing,
    isBreakerOpen: health.isBreakerOpen,
    isAtLimit: providersAtLimit({ limits: state.providerLimits ?? {}, nowMs }).includes(providerId),
    lastRateLimitAtMs: state.providerStrikes?.[providerId] ?? null,
    failure: state.providerAvailability[providerId]?.failure ?? null,
    nowMs,
  });
};
