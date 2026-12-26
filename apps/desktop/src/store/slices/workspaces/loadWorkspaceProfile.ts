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

export const loadWorkspaceProfile =
  ({ set, reads }: Deps) =>
  async ({ workspaceId }: Params): Promise<void> => {
    const claim = reads.claim({ key: workspaceId });
    const stored = await getWorkspaceById({ db: tauriDatabase, id: workspaceId });
    if (stored === null || stored.profile === undefined || !claim.isCurrent()) {
      return;
    }
    const { profile } = stored;
    set((state) => ({
      workspaces: state.workspaces.map((workspace) =>
        workspace.id === workspaceId ? { ...workspace, profile } : workspace,
      ),
    }));
  };
