import type { Agent, SessionEvent } from '@goodboy/types';
import type { SuggestionRebaseRequest } from './deriveNextSteps';
import { rebaseRequestKey } from './rebaseRequestKey';

type Params = {
  readonly events: ReadonlyArray<SessionEvent>;
  readonly agents: ReadonlyArray<Agent>;
};

export const latestRebaseRequests = ({
  events,
  agents,
}: Params): ReadonlyMap<string, SuggestionRebaseRequest> => {
  const requests = new Map<string, SuggestionRebaseRequest>();
  const agentsById = new Map<string, Agent>(agents.map((agent) => [agent.id, agent]));
  for (const event of events) {
    const projectId = event.payload?.projectId;
    if (event.kind !== 'rebase_requested' || projectId == null) {
      continue;
    }
    const agentId = event.payload?.agentId ?? null;
    const agent = agentId == null ? null : (agentsById.get(agentId) ?? null);
    requests.set(rebaseRequestKey({ mountId: event.payload?.mountId ?? null, projectId }), {
      behind: event.payload?.behind ?? null,
      baseBranch: event.payload?.branch ?? null,
      agentStatus: agent?.status ?? null,
    });
  }
  return requests;
};
