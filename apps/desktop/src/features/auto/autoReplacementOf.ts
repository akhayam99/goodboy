import type { AutoDelegation } from '@goodboy/db';
import type { AgentId } from '@goodboy/types';
import { delegationReplacesOf } from './delegationReplacesOf';

type Params = {
  readonly delegation: AutoDelegation;
  readonly delegations: ReadonlyArray<AutoDelegation>;
};

export const autoReplacementOf = ({ delegation, delegations }: Params): AgentId | null => {
  const later = [...delegations]
    .sort((first, second) => first.createdAt - second.createdAt)
    .find(
      (candidate) =>
        candidate.id !== delegation.id &&
        !candidate.isAdopted &&
        (candidate.retryOf === delegation.id ||
          delegationReplacesOf({ delegation: candidate }) === delegation.id),
    );
  return later?.childAgentId ?? null;
};
