import type { AutoDelegation } from '@goodboy/db';
import type { Agent, AgentId } from '@goodboy/types';
import { delegationCardOf } from '../chat/delegationCardOf';
import { delegationNodeOf } from '../chat/delegationNodeOf';
import { delegationMountIdOf } from '../delegationMountIdOf';
import { isAutoDelegationReplaced } from '../isAutoDelegationReplaced';
import { taskTitleOf } from '../taskTitleOf';
import type { LeadTreeAgentFact } from './leadTreeItemsOf';
import type { LeadTreeDelegation } from './leadTreeOf';

type Params = {
  readonly delegations: ReadonlyArray<AutoDelegation>;
  readonly agents: ReadonlyArray<Agent>;
  readonly ownSpendByAgentId: ReadonlyMap<AgentId, number>;
  readonly leadAgentId: AgentId;
};

export type LeadTreeFacts = Readonly<{
  delegations: ReadonlyArray<LeadTreeDelegation>;
  agentsById: ReadonlyMap<string, LeadTreeAgentFact>;
}>;

type ReplacedParams = {
  readonly delegation: AutoDelegation;
  readonly delegations: ReadonlyArray<AutoDelegation>;
};

const isReplacedFailure = ({ delegation, delegations }: ReplacedParams): boolean =>
  delegation.state === 'settled' &&
  delegation.outcome !== 'completed' &&
  isAutoDelegationReplaced({ delegation, delegations });

export const leadTreeDelegationsOf = ({
  delegations,
  agents,
  ownSpendByAgentId,
  leadAgentId,
}: Params): LeadTreeFacts => {
  const agentById = new Map(agents.map((agent) => [agent.id, agent]));
  const agentsById = new Map<string, LeadTreeAgentFact>();
  const facts = delegations
    .filter(
      (delegation) => !delegation.isAdopted && !isReplacedFailure({ delegation, delegations }),
    )
    .map((delegation): LeadTreeDelegation => {
      const agent = agentById.get(delegation.childAgentId);
      const card = delegationCardOf({ delegation, childAgent: agent ?? null });
      agentsById.set(delegation.childAgentId, {
        agentId: delegation.childAgentId,
        title: taskTitleOf({ request: delegation.request }) ?? agent?.name ?? '',
        agentKind: card.role,
        node: delegationNodeOf({ status: card.status }),
        word: card.status.word,
      });
      return {
        id: delegation.id,
        agentId: delegation.childAgentId,
        parentAgentId: agent?.parentAgentId ?? leadAgentId,
        retryOfId: delegation.retryOf,
        role: delegation.role,
        createdAt: delegation.createdAt,
        isSettled: delegation.state === 'settled',
        mountId: delegationMountIdOf({ delegation }),
        spendUsd: ownSpendByAgentId.get(delegation.childAgentId) ?? 0,
      };
    });
  return { delegations: facts, agentsById };
};
