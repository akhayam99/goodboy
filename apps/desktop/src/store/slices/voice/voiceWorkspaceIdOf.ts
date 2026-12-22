import type { SessionId, WorkspaceId } from '@goodboy/types';
import type { ModelState } from '../../runtime/models/selectModelContext';
import { sessionById } from '../sessions/sessionIndex';

type Params = {
  readonly state: Pick<ModelState, 'sessions'>;
  readonly sessionId: SessionId | null;
  readonly workspaceId: WorkspaceId | null;
};

export const voiceWorkspaceIdOf = ({
  state,
  sessionId,
  workspaceId,
}: Params): WorkspaceId | null => {
  const session = sessionId === null ? undefined : sessionById(state.sessions, sessionId);
  return session?.workspaceId ?? workspaceId;
};
