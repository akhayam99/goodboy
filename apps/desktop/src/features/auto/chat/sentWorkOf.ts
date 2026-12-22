import { isAutoInfrastructureReason } from '@goodboy/core/auto/infrastructure-reason';
import type { AutoDelegation } from '@goodboy/db';
import type { AgentId, Agent } from '@goodboy/types';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { delegationContinueOf } from '../delegationContinueOf';
import { displayPlacesOf } from '../displayPlacesOf';
import { displayTextOf } from '../displayTextOf';
import { delegationCardOf } from './delegationCardOf';
import { plainTextOf } from './plainTextOf';

type Params = {
  readonly view: AutoTreeView;
  readonly agents: ReadonlyArray<Agent>;
};

export type SentWork = Readonly<{
  key: string;
  agentId: AgentId;
  name: string;
  task: string;
  beforeMs: number;
}>;

type FailureParams = {
  readonly delegation: AutoDelegation;
};

const isInfrastructureFailure = ({ delegation }: FailureParams): boolean =>
  delegation.outcome === 'failed' && isAutoInfrastructureReason({ reason: delegation.reason });

export const sentWorkOf = ({ view, agents }: Params): ReadonlyArray<SentWork> => {
  const places = displayPlacesOf({ delegations: view.delegations });
  return view.delegations.flatMap((delegation): ReadonlyArray<SentWork> => {
    const given = delegationContinueOf({ delegation });
    if (given === null || given.from !== 'auto') {
      return [];
    }
    const continued = view.delegations.find((candidate) => candidate.id === delegation.retryOf);
    if (
      isInfrastructureFailure({ delegation }) ||
      (continued !== undefined && isInfrastructureFailure({ delegation: continued }))
    ) {
      return [];
    }
    const plain = plainTextOf({ text: given.text });
    const agent = agents.find((candidate) => candidate.id === delegation.childAgentId) ?? null;
    const task = plain === null ? '' : displayTextOf({ text: plain, places });
    if (task === '') {
      return [];
    }
    return [
      {
        key: `sent-work-${delegation.id}`,
        agentId: delegation.childAgentId,
        name: delegationCardOf({
          isReplaced: false,
          isLeadActive: false,
          delegation,
          childAgent: agent,
        }).roleLabel,
        task,
        beforeMs: delegation.createdAt,
      },
    ];
  });
};
