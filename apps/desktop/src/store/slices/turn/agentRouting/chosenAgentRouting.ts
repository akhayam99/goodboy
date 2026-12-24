import type { AutoDelegation } from '@goodboy/db';
import type { Agent } from '@goodboy/types';
import {
  autoChildRoutingOf,
  type AutoChildRouting,
} from '../../../../features/auto/autoChildRoutingOf';

type Params = {
  readonly agent: Pick<Agent, 'id' | 'providerOverride' | 'modelOverride' | 'effort'>;
  readonly delegations: ReadonlyArray<AutoDelegation>;
};

export const chosenAgentRouting = ({ agent, delegations }: Params): AutoChildRouting => {
  const latest = delegations
    .filter((delegation) => delegation.childAgentId === agent.id)
    .reduce<AutoDelegation | null>(
      (last, delegation) =>
        last === null || delegation.createdAt >= last.createdAt ? delegation : last,
      null,
    );
  if (latest === null) {
    return agent;
  }
  const given = autoChildRoutingOf({ delegation: latest });
  return given.providerOverride === undefined ? agent : given;
};
