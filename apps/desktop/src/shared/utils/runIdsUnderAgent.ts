import type { Agent, AgentId } from '@goodboy/types';

type Params = {
  readonly agents: ReadonlyArray<Pick<Agent, 'id' | 'runId' | 'parentAgentId'>>;
  readonly agentRunHistory: Readonly<Record<string, ReadonlyArray<string>>>;
  readonly agentId: AgentId;
};

export const runIdsUnderAgent = ({
  agents,
  agentRunHistory,
  agentId,
}: Params): ReadonlySet<string> => {
  const agentIds = new Set<string>([agentId]);
  for (const id of agentIds) {
    for (const agent of agents) {
      if (agent.parentAgentId === id) {
        agentIds.add(agent.id);
      }
    }
  }
  return new Set(
    agents
      .filter((agent) => agentIds.has(agent.id))
      .flatMap((agent) => [
        ...(agentRunHistory[agent.id] ?? []),
        ...(agent.runId == null ? [] : [agent.runId]),
      ]),
  );
};
