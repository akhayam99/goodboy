import type { AgentId } from '@goodboy/types';
import { cachedEndedRunIdsOf } from '../session-view/settle/cachedEndedRunIdsOf';
import type { EndedRunIdsState } from '../session-view/settle/endedRunIdsOf';
import type { WorkLead } from './state';

type Params = {
  readonly state: EndedRunIdsState;
  readonly leads: ReadonlyArray<WorkLead>;
};

export const endedLeadIdsOf = ({ state, leads }: Params): ReadonlyArray<AgentId> => {
  const sessionIds = [...new Set(leads.map((lead) => lead.sessionId))];
  const ended = new Set(
    sessionIds.flatMap((sessionId) => cachedEndedRunIdsOf({ state, sessionId })),
  );
  return leads
    .map((lead) => lead.view.tree.rootAgentId)
    .filter((rootAgentId) => ended.has(rootAgentId));
};
