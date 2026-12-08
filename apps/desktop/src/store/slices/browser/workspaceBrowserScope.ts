import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { WORKSPACE_BROWSER_SCOPE_PREFIX } from './workspaceBrowserScopePrefix';

type Params = {
  readonly workspaceId: WorkspaceId;
};

export const workspaceBrowserScope = ({ workspaceId }: Params): SessionId =>
  brandId<SessionId>({ value: `${WORKSPACE_BROWSER_SCOPE_PREFIX}${workspaceId}` });
