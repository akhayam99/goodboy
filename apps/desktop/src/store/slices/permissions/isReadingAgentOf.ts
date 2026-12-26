import type { AgentId, SessionId } from '@goodboy/types';
import type { AppState } from '../../types';
import { isConfinedWriterRole } from '../turn/isConfinedWriterRole';

type Params = {
  readonly state: Pick<AppState, 'sessionPhaseRuns' | 'autoTreeViews'>;
  readonly sessionId: SessionId | null;
  readonly agentId: AgentId | null;
};

export const isReadingAgentOf = ({ state, sessionId, agentId }: Params): boolean => {
  if (sessionId === null || agentId === null) {
    return false;
  }
  const agent = (state.sessionPhaseRuns[sessionId] ?? []).find((run) => run.id === agentId);
  if (agent?.kind === 'auto') {
    return true;
  }
  const delegation = (state.autoTreeViews[sessionId] ?? [])
    .flatMap((view) => view.delegations)
    .find((candidate) => candidate.childAgentId === agentId);
  return delegation !== undefined && !isConfinedWriterRole({ role: delegation.role });
};
