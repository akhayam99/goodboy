import type { ProviderRunId } from '@goodboy/types';
import { isTurnStreamActive } from '../../../../features/chat/turn';
import { isTurnSettling } from '../../../slices/turn/turnSettled';
import type { AppState } from '../../../types';

type Params = {
  readonly state: Pick<AppState, 'sessionPhaseRuns'>;
  readonly liveRunIds: ReadonlySet<string>;
};

export const runsUnderFinishedRowsOf = ({
  state,
  liveRunIds,
}: Params): ReadonlyArray<ProviderRunId> => {
  const nowMs = Date.now();
  const runIds: ProviderRunId[] = [];
  for (const agents of Object.values(state.sessionPhaseRuns)) {
    for (const agent of agents) {
      const runId = agent.runId;
      const isFinished = agent.status === 'failed' || agent.status === 'stopped';
      if (runId == null || !isFinished || !liveRunIds.has(runId) || isTurnStreamActive({ runId })) {
        continue;
      }
      if (isTurnSettling({ agentId: agent.id, nowMs })) {
        continue;
      }
      runIds.push(runId);
    }
  }
  return runIds;
};
