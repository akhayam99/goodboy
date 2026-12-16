import type { Agent, SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
};

export const runningAgentsOf = ({ state, sessionId }: Params): ReadonlyArray<Agent> =>
  (state.sessionPhaseRuns[sessionId] ?? []).filter(
    (agent) => agent.deletedAt == null && state.agentTurnState[agent.id]?.kind === 'running',
  );
