import type { Agent, SessionId } from '@goodboy/types';
import type { AppState } from '../../../store/types';
import { cachedSessionRunStatesOf } from '../../../store/runtime/live-work/cachedSessionRunStatesOf';

type Params = {
  readonly state: AppState;
  readonly sessionId: SessionId;
};

const NO_AGENTS: ReadonlyArray<Agent> = [];

export const runningAgentsOf = ({ state, sessionId }: Params): ReadonlyArray<Agent> => {
  const running = new Set(
    cachedSessionRunStatesOf({ state, sessionId }).flatMap(({ agentId, run }) =>
      run === 'running' ? [agentId] : [],
    ),
  );
  return [...(state.sessionPhaseRuns[sessionId] ?? NO_AGENTS)]
    .filter((agent) => running.has(agent.id))
    .sort((left, right) => left.ordinal - right.ordinal);
};
