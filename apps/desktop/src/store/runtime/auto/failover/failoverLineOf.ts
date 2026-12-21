import type { FailoverCause } from '@goodboy/core/auto';
import type { ProviderId } from '@goodboy/types';
import { PROVIDER_LABEL } from '../../../../features/providers/providerLabel';

const WHY: Readonly<Record<FailoverCause, string>> = {
  authentication: 'signed out',
  usage_limit: 'out of quota',
  rate_limit: 'rate limited',
  unreachable: 'not reachable',
  model_not_available: "its model isn't on this account",
};

type Params = {
  readonly roleLabel: string;
  readonly from: ProviderId;
  readonly to: ProviderId;
  readonly failure: FailoverCause;
};

export const failoverLineOf = ({ roleLabel, from, to, failure }: Params): string =>
  from === to
    ? `resumed ${roleLabel} on ${PROVIDER_LABEL[to]}, it is back`
    : `moved ${roleLabel} from ${PROVIDER_LABEL[from]} to ${PROVIDER_LABEL[to]}: ${WHY[failure]}`;
