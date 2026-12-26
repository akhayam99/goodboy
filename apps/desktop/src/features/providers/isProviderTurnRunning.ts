import type { ProviderId } from '@goodboy/types';
import type { AppState } from '../../store/types';
import { isTurnStateLive } from '../session/agent-lifecycle';

type Params = {
  readonly state: AppState;
  readonly providerId: ProviderId;
};

export const isProviderTurnRunning = ({ state, providerId }: Params): boolean => {
  const liveRunIds = new Set<string>();
  for (const turn of Object.values(state.agentTurnState)) {
    if ('runId' in turn && isTurnStateLive({ turnState: turn, includeBlocked: true })) {
      liveRunIds.add(turn.runId);
    }
  }
  if (liveRunIds.size === 0) {
    return false;
  }
  return Object.values(state.runRouting).some((runs) =>
    Object.entries(runs).some(
      ([runId, routing]) => liveRunIds.has(runId) && routing.provider === providerId,
    ),
  );
};
