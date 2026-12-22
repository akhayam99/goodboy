import { isTurnStateLive } from '../../../../features/session/agent-lifecycle';
import type { AppState } from '../../../types';

type Params = {
  readonly state: Pick<AppState, 'sessionPhaseRuns' | 'agentTurnState'>;
};

export const hasRunningWorkOf = ({ state }: Params): boolean => {
  const isTurnLive = Object.values(state.agentTurnState).some((turnState) =>
    isTurnStateLive({ turnState, includeBlocked: true }),
  );
  if (isTurnLive) {
    return true;
  }
  return Object.values(state.sessionPhaseRuns).some((agents) =>
    agents.some((agent) => agent.status === 'running'),
  );
};
