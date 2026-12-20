import type { SessionId } from '@goodboy/types';
import type { AppState } from '../../store/types';
import { sessionById } from '../../store/slices/sessions/sessionIndex';
import { findById } from '../../shared/utils/findById';
import { scopeWorkspaceOf } from '../../store/slices/browser/scopeWorkspaceOf';

type Params = {
  readonly state: Pick<AppState, 'sessions' | 'workspaces'>;
  readonly sessionId: SessionId;
};

const FALLBACK = 'this workspace';

export const workspaceNameOf = ({ state, sessionId }: Params): string => {
  const workspaceId =
    scopeWorkspaceOf({ sessionId }) ?? sessionById(state.sessions, sessionId)?.workspaceId ?? null;
  if (workspaceId === null) {
    return FALLBACK;
  }
  return findById(state.workspaces, workspaceId)?.name ?? FALLBACK;
};
