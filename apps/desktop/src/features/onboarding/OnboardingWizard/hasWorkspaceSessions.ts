import { listArchivedSessionsForWorkspace, listSessionsForWorkspace } from '@goodboy/db';
import type { WorkspaceId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';

type Params = {
  readonly workspaceId: WorkspaceId;
};

export const hasWorkspaceSessions = async ({ workspaceId }: Params): Promise<boolean> => {
  const live = await listSessionsForWorkspace(tauriDatabase, workspaceId);
  if (live.length > 0) {
    return true;
  }
  return (await listArchivedSessionsForWorkspace(tauriDatabase, workspaceId)).length > 0;
};
