import type { SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { runningAgentsOf } from './runningAgentsOf';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
};

export const agentsWordOf = ({ state, sessionId }: Params): string => {
  const agents = (state.sessionPhaseRuns[sessionId] ?? []).filter(
    (agent) => agent.deletedAt == null,
  );
  const turns = agents.map((agent) => state.agentTurnState[agent.id]?.kind ?? null);
  const blocked = turns.filter((kind) => kind === 'blocked').length;
  if (blocked > 0) {
    return `${blocked} waiting for you`;
  }
  if (turns.some((kind) => kind === 'error')) {
    return 'One failed';
  }
  const running = runningAgentsOf({ state, sessionId }).length;
  return running > 0 ? `${running} running` : 'None running';
};
