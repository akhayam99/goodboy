import type { SessionId, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../store';
import { sessionById } from '../../store/slices/sessions/sessionIndex';
import { scopeWorkspaceOf } from '../../store/slices/browser/scopeWorkspaceOf';

type Params = {
  readonly sessionId: SessionId;
};

export const browserWorkspaceOf = ({ sessionId }: Params): WorkspaceId | null =>
  scopeWorkspaceOf({ sessionId }) ??
  sessionById(useAppStore.getState().sessions, sessionId)?.workspaceId ??
  null;
