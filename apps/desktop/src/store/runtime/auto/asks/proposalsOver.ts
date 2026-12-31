import type { AutoDelegation } from '@goodboy/db';
import { delegationReplacesOf } from '../../../../features/auto/delegationReplacesOf';

type Params = {
  readonly asking: Pick<AutoDelegation, 'id' | 'childAgentId'>;
  readonly delegations: ReadonlyArray<AutoDelegation>;
};

export const proposalsOver = ({ asking, delegations }: Params): ReadonlyArray<AutoDelegation> =>
  delegations.filter(
    (delegation) =>
      delegation.state === 'awaiting_confirm' &&
      (delegation.childAgentId === asking.childAgentId ||
        delegation.retryOf === asking.id ||
        delegationReplacesOf({ delegation }) === asking.id),
  );
