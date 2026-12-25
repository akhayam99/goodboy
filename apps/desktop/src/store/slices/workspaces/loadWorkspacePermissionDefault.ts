import { getWorkspaceById } from '@goodboy/db';
import type { WorkspaceId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import type { LatestOnly } from '../../runtime/state-writes/latestOnly';
import type { SetFn } from './types';

type Deps = {
  readonly set: SetFn;
  readonly reads: LatestOnly;
};

type Params = {
  readonly workspaceId: WorkspaceId;
};

export const loadWorkspacePermissionDefault =
  ({ set, reads }: Deps) =>
  async ({ workspaceId }: Params): Promise<void> => {
    const claim = reads.claim({ key: workspaceId });
    const mode = (await getWorkspaceById({ db: tauriDatabase, id: workspaceId }))
      ?.defaultPermissionMode;
    if (mode === undefined || !claim.isCurrent()) {
      return;
    }
    set((state) => ({
      workspaces: state.workspaces.map((workspace) =>
        workspace.id === workspaceId ? { ...workspace, defaultPermissionMode: mode } : workspace,
      ),
    }));
  };
