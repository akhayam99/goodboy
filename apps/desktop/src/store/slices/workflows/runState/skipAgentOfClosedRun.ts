import type { AgentId, SessionId } from '@goodboy/types';
import { isoNow } from '@goodboy/types/helpers';
import { invokeAgentUpdateStatus } from '../../../../features/workflows/workflows';
import type { SetFn } from '../types';

type Params = {
  readonly set: SetFn;
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
};

export const skipAgentOfClosedRun = async ({ set, sessionId, agentId }: Params): Promise<void> => {
  const skipped = await invokeAgentUpdateStatus(agentId, {
    status: 'skipped',
    completedAt: isoNow(),
  });
  set((state) => ({
    sessionPhaseRuns: {
      ...state.sessionPhaseRuns,
      [sessionId]: (state.sessionPhaseRuns[sessionId] ?? []).map((agent) =>
        agent.id === agentId ? skipped : agent,
      ),
    },
  }));
};
