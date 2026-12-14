import type { ProviderAvailabilityState } from '@goodboy/core/providers';
import { isProviderId } from '@goodboy/types/helpers';
import type { ProviderId } from '@goodboy/types';
import type { AppStore } from '../../store';

const STATES_AUTO_SKIPS: ReadonlyArray<ProviderAvailabilityState> = [
  'signed-out',
  'down',
  'rate-limited',
];

type Params = {
  readonly availability: AppStore['providerAvailability'] | undefined;
};

export const unavailableProvidersOf = ({ availability }: Params): ReadonlyArray<ProviderId> =>
  Object.entries(availability ?? {}).flatMap(([providerId, entry]) =>
    entry !== undefined && isProviderId(providerId) && STATES_AUTO_SKIPS.includes(entry.state)
      ? [providerId]
      : [],
  );
