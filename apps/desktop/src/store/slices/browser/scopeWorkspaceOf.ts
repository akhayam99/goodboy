import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { WORKSPACE_BROWSER_SCOPE_PREFIX } from './workspaceBrowserScopePrefix';

type Params = {
  readonly sessionId: SessionId;
};

export const scopeWorkspaceOf = ({ sessionId }: Params): WorkspaceId | null => {
  if (!sessionId.startsWith(WORKSPACE_BROWSER_SCOPE_PREFIX)) {
    return null;
  }
  const workspaceId = sessionId.slice(WORKSPACE_BROWSER_SCOPE_PREFIX.length);
  if (workspaceId === '') {
    return null;
  }
  return brandId<WorkspaceId>({ value: workspaceId });
};
