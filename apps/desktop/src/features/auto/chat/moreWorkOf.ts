import { isAutoInfrastructureReason } from '@goodboy/core/auto/infrastructure-reason';
import type { AutoDelegation } from '@goodboy/db';
import { delegationContinueOf } from '../delegationContinueOf';
import { plainTextOf } from './plainTextOf';

type Params = {
  readonly delegation: AutoDelegation;
  readonly delegations: ReadonlyArray<AutoDelegation>;
};

type FailureParams = {
  readonly delegation: AutoDelegation;
};

const isInfrastructureFailure = ({ delegation }: FailureParams): boolean =>
  delegation.outcome === 'failed' && isAutoInfrastructureReason({ reason: delegation.reason });

export const moreWorkOf = ({ delegation, delegations }: Params): string | null => {
  const given = delegationContinueOf({ delegation });
  if (given === null || given.from !== 'auto') {
    return null;
  }
  const continued = delegations.find((candidate) => candidate.id === delegation.retryOf);
  if (continued !== undefined && isInfrastructureFailure({ delegation: continued })) {
    return null;
  }
  return plainTextOf({ text: given.text });
};
