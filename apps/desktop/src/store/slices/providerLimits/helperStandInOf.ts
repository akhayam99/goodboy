import type { ProviderId } from '@goodboy/types';
import type { ProviderStandIn } from '../../../features/providers/failure/providerFailureTypes';
import { attemptFailureOf } from './attemptFailureOf';
import { helperOutageOf } from './helperOutageOf';
import type { HelperChainParams } from './helperPoolTypes';

type Params = HelperChainParams & {
  readonly answeredBy: ProviderId;
};

export const helperStandInOf = ({
  first,
  attempts,
  answeredBy,
  ...pool
}: Params): ProviderStandIn | null => {
  const { providerId } = first;
  if (answeredBy === providerId) {
    return null;
  }
  const own = attempts.filter((attempt) => attempt.model.providerId === providerId).at(-1);
  const out =
    own === undefined
      ? helperOutageOf({ ...pool, providerId })
      : attemptFailureOf({ attempt: own });
  return { out: out ?? { providerId, cause: { kind: 'timeout' }, reason: null }, answeredBy };
};
