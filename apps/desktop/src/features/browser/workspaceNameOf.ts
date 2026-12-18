import type { SessionId } from '@goodboy/types';
import type { AppState } from '../../store/types';
import { scopeWorkspaceOf } from '../../store/slices/browser/scopeWorkspaceOf';

type Params = {
  readonly state: Pick<AppState, 'sessions' | 'workspaces'>;
  readonly sessionId: SessionId;
};

const FALLBACK = 'this workspace';

export const workspaceNameOf = ({ state, sessionId }: Params): string => {
  const workspaceId =
    scopeWorkspaceOf({ sessionId }) ??
    state.sessions.find((session) => session.id === sessionId)?.workspaceId ??
    null;
  if (workspaceId === null) {
    return FALLBACK;
  }
  return state.workspaces.find((workspace) => workspace.id === workspaceId)?.name ?? FALLBACK;
};
