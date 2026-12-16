import type { AgentId, SessionId } from '@goodboy/types';
import { isLiveSession } from '../../../shared/utils/isLiveSession';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
};

type AgentParams = Params & {
  readonly agentId: AgentId;
};

type AgentOfParams = Params;

export const pageSendAgentOf = ({ state, sessionId }: AgentOfParams): AgentId | null => {
  if (!isLiveSession({ session: sessionById(state.sessions, sessionId) })) {
    return null;
  }
  const runs = state.sessionPhaseRuns[sessionId] ?? [];
  const selectedId = state.selectedAgentId[sessionId] ?? null;
  return (runs.find((run) => run.id === selectedId) ?? runs[0])?.id ?? selectedId;
};

export const isPageSendAgentValid = ({ state, sessionId, agentId }: AgentParams): boolean => {
  if (!isLiveSession({ session: sessionById(state.sessions, sessionId) })) {
    return false;
  }
  const isTarget = (state.sessionPhaseRuns[sessionId] ?? []).some((run) => run.id === agentId);
  return isTarget || state.selectedAgentId[sessionId] === agentId;
};
