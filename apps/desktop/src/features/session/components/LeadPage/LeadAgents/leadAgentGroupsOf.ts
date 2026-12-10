import type { Agent } from '@goodboy/types';
import { isLeadAgentActive } from './isLeadAgentActive';
import { leadAgentTimeOf } from './leadAgentTimeOf';

type Params = {
  readonly agents: ReadonlyArray<Agent>;
};

type AgentParams = {
  readonly agent: Agent;
};

type Groups = {
  readonly active: ReadonlyArray<Agent>;
  readonly finished: ReadonlyArray<Agent>;
};

const endedMsOf = ({ agent }: AgentParams): number => {
  const at = leadAgentTimeOf({ agent });
  return at === null ? 0 : Date.parse(at);
};

export const leadAgentGroupsOf = ({ agents }: Params): Groups => ({
  active: agents.filter((agent) => isLeadAgentActive({ agent })),
  finished: agents
    .filter((agent) => !isLeadAgentActive({ agent }))
    .sort((first, second) => endedMsOf({ agent: second }) - endedMsOf({ agent: first })),
});
