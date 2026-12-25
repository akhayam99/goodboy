import { PROVIDER_LABEL } from '../providerLabel';
import { providerFailureLineOf } from './providerFailureLineOf';
import type { ProviderStandIn } from './providerFailureTypes';

type Params = {
  readonly standIn: ProviderStandIn;
  readonly nowMs?: number;
};

export const standInLineOf = ({ standIn, nowMs = Date.now() }: Params): string => {
  const { cause, providerId, reason } = standIn.out;
  const why = providerFailureLineOf({ cause, providerId, hasReason: reason !== null, nowMs });
  const [first = why] = why.split(/(?<=\.) (?=[A-Z])/);
  return `${first} ${PROVIDER_LABEL[standIn.answeredBy]} answered.`;
};
