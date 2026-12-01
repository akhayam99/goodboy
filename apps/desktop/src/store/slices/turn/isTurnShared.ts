import { hasOtherSessionTurnSince } from '@goodboy/db';
import type { AgentId, IsoDateTime, SessionId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import type { GetFn } from '../../slice-types';

type Params = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly startedAt: IsoDateTime;
};

export const isTurnShared = async ({
  get,
  sessionId,
  agentId,
  startedAt,
}: Params): Promise<boolean> => {
  const state = get();
  const isOtherRunning = (state.sessionPhaseRuns[sessionId] ?? []).some(
    (agent) => agent.id !== agentId && state.agentTurnState[agent.id]?.kind === 'running',
  );
  if (isOtherRunning) {
    return true;
  }
  return hasOtherSessionTurnSince({
    db: tauriDatabase,
    sessionId,
    agentId,
    sinceMs: Date.parse(startedAt),
  });
};
