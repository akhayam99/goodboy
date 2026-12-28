import type { Agent, AgentId } from '@goodboy/types';

type Params = {
  readonly agents: ReadonlyArray<Pick<Agent, 'id' | 'parentAgentId'>>;
  readonly agentId: AgentId;
};

export const agentRunIdsOf = ({ agents, agentId }: Params): ReadonlyArray<AgentId> => [
  agentId,
  ...agents.filter((agent) => agent.parentAgentId === agentId).map((agent) => agent.id),
];
