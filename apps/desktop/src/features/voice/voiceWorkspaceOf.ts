import type { WorkspaceId } from '@goodboy/types';
import { sessionById } from '../../store/slices/sessions/sessionIndex';
import type { AppStore } from '../../store/store';

type Params = {
  readonly state: AppStore;
};

export const voiceWorkspaceOf = ({ state }: Params): WorkspaceId | null => {
  const sessionId = state.currentSessionId;
  const session = sessionId === null ? undefined : sessionById(state.sessions, sessionId);
  return session?.workspaceId ?? state.currentWorkspaceId ?? null;
};
