import type { ProviderId } from '@goodboy/types';
import { helperPoolOf } from './helperPoolOf';
import type { HelperPoolParams } from './helperPoolTypes';

export const helperProvidersOf = ({ ...pool }: HelperPoolParams): ReadonlyArray<ProviderId> => {
  const { connectedProviders, enabledProviders } = helperPoolOf(pool);
  return enabledProviders === null
    ? connectedProviders
    : enabledProviders.filter((providerId) => connectedProviders.includes(providerId));
};
