import type { AutoDelegation } from '@goodboy/db';
import { agentTriesOf, type AgentTry } from './agentTriesOf';

type Params = {
  readonly delegations: ReadonlyArray<AutoDelegation>;
  readonly all: ReadonlyArray<AutoDelegation>;
};

export type GroupTries = Readonly<{
  byDelegation: ReadonlyMap<string, ReadonlyArray<AgentTry>>;
  claimedIds: ReadonlySet<string>;
}>;

export const groupTriesOf = ({ delegations, all }: Params): GroupTries => {
  const byDelegation = new Map(
    delegations.map((delegation) => [
      delegation.id,
      agentTriesOf({ delegation, delegations: all }),
    ]),
  );
  const claimedIds = new Set([...byDelegation.values()].flat().map((attempt) => attempt.key));
  return { byDelegation, claimedIds };
};
