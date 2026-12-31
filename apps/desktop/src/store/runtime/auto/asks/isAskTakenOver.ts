import type { AutoDelegation } from '@goodboy/db';
import { delegationClosedOf } from '../../../../features/auto/delegationClosedOf';
import { delegationReleaseOf } from '../../../../features/auto/delegationReleaseOf';
import { delegationReplacesOf } from '../../../../features/auto/delegationReplacesOf';
import { isAutoDelegationDeclined } from '../../../../features/auto/isAutoDelegationDeclined';

type Params = {
  readonly delegation: AutoDelegation;
  readonly delegations: ReadonlyArray<AutoDelegation>;
};

export const isAskTakenOver = ({ delegation, delegations }: Params): boolean =>
  delegationReleaseOf({ delegation }) !== null ||
  delegationClosedOf({ delegation }) !== null ||
  delegations.some(
    (later) =>
      later.id !== delegation.id &&
      later.state !== 'awaiting_confirm' &&
      !isAutoDelegationDeclined({ delegation: later }) &&
      (later.retryOf === delegation.id ||
        delegationReplacesOf({ delegation: later }) === delegation.id),
  );
