import type { SessionId } from '@goodboy/types';
import { liveAgentsOf } from './liveAgentsOf';

type Params = {
  readonly state: Parameters<typeof liveAgentsOf>[0]['state'];
  readonly sessionIds: ReadonlyArray<SessionId>;
};

export const liveAgentCountIn = ({ state, sessionIds }: Params): number =>
  sessionIds.reduce((sum, sessionId) => sum + liveAgentsOf({ state, sessionId }).length, 0);
