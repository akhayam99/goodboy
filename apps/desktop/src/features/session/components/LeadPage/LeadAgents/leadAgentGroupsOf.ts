import type { Agent } from '@goodboy/types';

type Params = {
  readonly agents: ReadonlyArray<Agent>;
};

type ActiveParams = {
  readonly agent: Agent;
};

type Groups = {
  readonly active: ReadonlyArray<Agent>;
  readonly finished: ReadonlyArray<Agent>;
};

const isActive = ({ agent }: ActiveParams): boolean =>
  agent.status === 'running' || agent.status === 'pending';

export const leadAgentGroupsOf = ({ agents }: Params): Groups => ({
  active: agents.filter((agent) => isActive({ agent })),
  finished: agents.filter((agent) => !isActive({ agent })),
});
