import type { EstimateKey } from '@goodboy/core/estimates';
import type { AutoDelegation } from '@goodboy/db';
import type { Agent } from '@goodboy/types';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { autoChildLabelsOf } from '../autoChildLabelsOf';
import { handoffOf, type Handoff } from '../handoffOf';
import { isAutoLeadActiveOf } from '../isAutoLeadActiveOf';
import { isAutoDelegationReplaced } from '../isAutoDelegationReplaced';
import { agentEstimateKeyOf } from './agentEstimateKeyOf';
import { agentRowStateOf, type AgentRowState } from './agentRowStateOf';
import { cardTitleOf } from './cardTitleOf';
import { delegationCardOf, type DelegationCardModel } from './delegationCardOf';
import { revisionWordOf } from './revisionWordOf';

export type AgentRow = Readonly<{
  delegation: AutoDelegation;
  card: DelegationCardModel;
  name: string;
  revision: string | null;
  state: AgentRowState;
  handoff: Handoff | null;
  estimateKey: EstimateKey | null;
}>;

type Params = {
  readonly view: AutoTreeView;
  readonly delegations: ReadonlyArray<AutoDelegation>;
  readonly agents: ReadonlyArray<Agent>;
};

export const agentRowsOf = ({ view, delegations, agents }: Params): ReadonlyArray<AgentRow> => {
  const labels = autoChildLabelsOf({ delegations: view.delegations });
  const isLeadActive = isAutoLeadActiveOf({ phase: view.tree.phase });
  return delegations.map((delegation) => {
    const card = delegationCardOf({
      delegation,
      childAgent: agents.find((agent) => agent.id === delegation.childAgentId) ?? null,
      isReplaced: isAutoDelegationReplaced({ delegation, delegations: view.delegations }),
      isLeadActive,
    });
    return {
      delegation,
      card,
      name: labels.get(card.childAgentId) ?? card.task ?? cardTitleOf({ card }),
      revision: revisionWordOf({ card }),
      state: agentRowStateOf({ card }),
      handoff: handoffOf({
        state: card.status.state,
        delegation,
        delegations: view.delegations,
        labels,
        subject: 'it',
      }),
      estimateKey: agentEstimateKeyOf({ delegation, card }),
    };
  });
};
