import type { ProviderAvailabilityState } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import { PROVIDER_LABEL } from '../../../../features/providers/providerLabel';

const PROBLEM: Readonly<Record<ProviderAvailabilityState, string>> = {
  'signed-out': 'is signed out',
  quota: 'is out of quota',
  'rate-limited': 'is rate limited',
  down: 'cannot be reached',
  available: 'stopped',
  unknown: 'stopped',
};

type Params = {
  readonly roleLabel: string;
  readonly provider: ProviderId;
  readonly state: ProviderAvailabilityState;
};

type Ask = {
  readonly title: string;
  readonly body: string;
};

export const signInAskOf = ({ roleLabel, provider, state }: Params): Ask => {
  const name = PROVIDER_LABEL[provider];
  const fix = state === 'signed-out' ? `Sign in to ${name}` : `Check ${name}`;
  return {
    title: `${name} ${PROBLEM[state]}`,
    body: `No other provider can take the ${roleLabel} now. ${fix} and the work goes on by itself.`,
  };
};
