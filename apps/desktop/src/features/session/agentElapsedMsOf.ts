import type { Agent } from '@goodboy/types';

type Params = {
  readonly agent: Pick<Agent, 'startedAt' | 'completedAt'>;
  readonly now: number;
};

export const agentElapsedMsOf = ({ agent, now }: Params): number => {
  if (agent.startedAt === undefined) {
    return 0;
  }
  const start = Date.parse(agent.startedAt);
  const end = agent.completedAt === undefined ? now : Date.parse(agent.completedAt);
  const span = end - start;
  return Number.isFinite(span) && span > 0 ? span : 0;
};
