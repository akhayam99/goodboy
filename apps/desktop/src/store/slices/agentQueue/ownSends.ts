import type { AgentId } from '@goodboy/types';

const SEND_WINDOW_MS = 30_000;

const marks = new Map<AgentId, number>();

type AgentParams = {
  readonly agentId: AgentId;
};

export const ownSends = {
  mark: ({ agentId }: AgentParams): void => {
    marks.set(agentId, Date.now());
  },
  drop: ({ agentId }: AgentParams): void => {
    marks.delete(agentId);
  },
  claim: ({ agentId }: AgentParams): boolean => {
    const markedAtMs = marks.get(agentId);
    marks.delete(agentId);
    return markedAtMs !== undefined && Date.now() - markedAtMs <= SEND_WINDOW_MS;
  },
};
