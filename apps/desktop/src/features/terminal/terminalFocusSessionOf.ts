import type { Session, SessionId, WorkspaceId } from '@goodboy/types';
import { sessionById } from '../../store/slices/sessions/sessionIndex';

type Params = {
  readonly state: {
    readonly sessions: ReadonlyArray<Session>;
    readonly currentSessionId: SessionId | null;
  };
  readonly sessionId: SessionId | null;
  readonly workspaceId: WorkspaceId;
};

export const terminalFocusSessionOf = ({
  state,
  sessionId,
  workspaceId,
}: Params): SessionId | null => {
  if (sessionId === null || state.currentSessionId === null) {
    return sessionId;
  }
  const focused = sessionById(state.sessions, state.currentSessionId);
  return focused?.workspaceId === workspaceId ? focused.id : sessionId;
};
