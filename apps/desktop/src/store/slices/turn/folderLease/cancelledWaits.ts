import type { AgentId } from '@goodboy/types';

type Params = Readonly<{ agentId: AgentId }>;

const createCancelledWaits = () => {
  const cancelled = new Set<AgentId>();
  const mark = ({ agentId }: Params): void => {
    cancelled.add(agentId);
  };
  const take = ({ agentId }: Params): boolean => cancelled.delete(agentId);
  return { mark, take };
};

export const cancelledWaits = createCancelledWaits();
