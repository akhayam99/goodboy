import type { Agent, IsoDateTime } from '@goodboy/types';
import { isLeadAgentActive } from './isLeadAgentActive';

type Params = {
  readonly agent: Agent;
};

export const leadAgentTimeOf = ({ agent }: Params): IsoDateTime | null => {
  const startedAt = agent.startedAt ?? null;
  if (isLeadAgentActive({ agent })) {
    return startedAt;
  }
  return agent.completedAt ?? agent.lastFinishedAt ?? agent.stoppedAt ?? startedAt;
};
