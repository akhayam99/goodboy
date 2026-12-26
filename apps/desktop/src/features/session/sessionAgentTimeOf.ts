import type { Agent } from '@goodboy/types';
import { agentElapsedMsOf } from './agentElapsedMsOf';

type Params = {
  readonly agents: ReadonlyArray<Pick<Agent, 'startedAt' | 'completedAt' | 'deletedAt'>>;
  readonly now: number;
};

export const sessionAgentTimeOf = ({ agents, now }: Params): number =>
  agents
    .filter((agent) => agent.deletedAt === undefined)
    .reduce((sum, agent) => sum + agentElapsedMsOf({ agent, now }), 0);
