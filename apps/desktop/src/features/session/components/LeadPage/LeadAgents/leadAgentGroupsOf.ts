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

const isInFlight = ({ agent }: ActiveParams): boolean =>
  agent.status === 'running' || agent.status === 'pending';

export const leadAgentGroupsOf = ({ agents }: Params): Groups => ({
  active: agents.filter((agent) => isInFlight({ agent })),
  finished: agents.filter((agent) => !isInFlight({ agent })),
});
