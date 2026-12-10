import type { AgentId, Agent } from '@goodboy/types';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { delegationContinueOf } from '../delegationContinueOf';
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

export const sentWorkOf = ({ view, agents }: Params): ReadonlyArray<SentWork> =>
  view.delegations.flatMap((delegation): ReadonlyArray<SentWork> => {
    const given = delegationContinueOf({ delegation });
    if (given === null || given.from !== 'auto') {
      return [];
    }
    const task = plainTextOf({ text: given.text });
    const agent = agents.find((candidate) => candidate.id === delegation.childAgentId) ?? null;
    if (task === null) {
      return [];
    }
    return [
      {
        key: `sent-work-${delegation.id}`,
        agentId: delegation.childAgentId,
        name: delegationCardOf({ delegation, childAgent: agent }).roleLabel,
        task,
        beforeMs: delegation.createdAt,
      },
    ];
  });
