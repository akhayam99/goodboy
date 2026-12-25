import { getWorkspaceById } from '@goodboy/db';
import type { WorkspaceId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import type { SetFn } from './types';

type Deps = {
  readonly set: SetFn;
};

type Params = {
  readonly workspaceId: WorkspaceId;
};

export const loadWorkspacePermissionDefault =
  ({ set }: Deps) =>
  async ({ workspaceId }: Params): Promise<void> => {
    const mode = (await getWorkspaceById({ db: tauriDatabase, id: workspaceId }))
      ?.defaultPermissionMode;
    if (mode === undefined) {
      return;
    }
    set((state) => ({
      workspaces: state.workspaces.map((workspace) =>
        workspace.id === workspaceId ? { ...workspace, defaultPermissionMode: mode } : workspace,
      ),
    }));
  };
