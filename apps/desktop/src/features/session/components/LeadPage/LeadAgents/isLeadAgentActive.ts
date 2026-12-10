import type { Agent } from '@goodboy/types';

type Params = {
  readonly agent: Agent;
};

export const isLeadAgentActive = ({ agent }: Params): boolean =>
  agent.status === 'running' || agent.status === 'pending';
