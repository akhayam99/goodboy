import {
  providerAvailabilityOf,
  providersAtLimit,
  type ProviderAvailabilityState,
} from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import type { AppStore } from '../../store';
import { providersCoolingDown } from '../../../features/providers/taskModelRouting';

type Params = {
  readonly state: Pick<
    AppStore,
    | 'providerHealth'
    | 'providerLimits'
    | 'providerStrikes'
    | 'providerAvailability'
    | 'providerCooldowns'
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
    isAtLimit:
      providersAtLimit({ limits: state.providerLimits ?? {}, nowMs }).includes(providerId) ||
      providersCoolingDown({ cooldowns: state.providerCooldowns ?? {}, nowMs }).includes(
        providerId,
      ),
    lastRateLimitAtMs: state.providerStrikes?.[providerId] ?? null,
    failure: state.providerAvailability[providerId]?.failure ?? null,
    nowMs,
  });
};
