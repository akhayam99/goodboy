import type { Agent, AgentId } from '@goodboy/types';
import type { AutoTreeView } from '../../../../../store/slices/auto-view/state';
import { agentCardOf } from '../../../../auto/chat/agentCardOf';
import { agentRowLineOf } from '../../../../auto/chat/agentRowLineOf';
import { agentRowsOf } from '../../../../auto/chat/agentRowsOf';
import { isLeadAgentActive } from './isLeadAgentActive';

type Params = {
  readonly views: ReadonlyArray<AutoTreeView>;
  readonly agents: ReadonlyArray<Agent>;
};

export const leadAgentTitlesOf = ({ views, agents }: Params): ReadonlyMap<AgentId, string> => {
  const activeIds = new Set<AgentId>(
    agents.filter((agent) => isLeadAgentActive({ agent })).map((agent) => agent.id),
  );
  const rows = views
    .flatMap((view) => agentRowsOf({ view, delegations: view.delegations, agents }))
    .sort((first, second) => first.delegation.createdAt - second.delegation.createdAt);
  return new Map(
    rows.map(({ card, name, state }) => [
      card.childAgentId,
      activeIds.has(card.childAgentId)
        ? name
        : agentRowLineOf({ card, lines: agentCardOf({ card }), state, name }),
    ]),
  );
};
