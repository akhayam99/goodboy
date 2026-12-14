import type { ProviderFailureClass } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import { PROVIDER_LABEL } from '../../../../features/providers/providerLabel';

const WHY: Readonly<Record<ProviderFailureClass, string>> = {
  authentication: 'signed out',
  usage_limit: 'out of quota',
  rate_limit: 'rate limited',
  unreachable: 'not reachable',
};

type Params = {
  readonly roleLabel: string;
  readonly from: ProviderId;
  readonly to: ProviderId;
  readonly failure: ProviderFailureClass;
};

export const failoverLineOf = ({ roleLabel, from, to, failure }: Params): string =>
  from === to
    ? `resumed ${roleLabel} on ${PROVIDER_LABEL[to]}, it is back`
    : `moved ${roleLabel} from ${PROVIDER_LABEL[from]} to ${PROVIDER_LABEL[to]}: ${WHY[failure]}`;
