import type { AgentId } from '@goodboy/types';

const running = new Map<AgentId, number>();

type AgentParams = {
  readonly agentId: AgentId;
};

type OpenParams = AgentParams & {
  readonly count: number;
};

export const automaticStarts = {
  open: ({ agentId, count }: OpenParams): void => {
    running.set(agentId, count);
  },
  close: ({ agentId }: AgentParams): void => {
    running.delete(agentId);
  },
  countOf: ({ agentId }: AgentParams): number => running.get(agentId) ?? 0,
};
