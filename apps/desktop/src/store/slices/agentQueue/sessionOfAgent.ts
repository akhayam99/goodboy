import type { AgentId, SessionId } from '@goodboy/types';
import type { GetFn } from './types';

type Params = Readonly<{
  get: GetFn;
  agentId: AgentId;
}>;

export const sessionOfAgent = ({ get, agentId }: Params): SessionId | undefined => {
  for (const runs of Object.values(get().sessionPhaseRuns)) {
    const found = runs.find((agent) => agent.id === agentId);
    if (found !== undefined) {
      return found.sessionId;
    }
  }
  return undefined;
};
