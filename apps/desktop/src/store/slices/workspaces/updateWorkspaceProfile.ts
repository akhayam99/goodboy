import type { Workspace, WorkspaceId, WorkspaceProfile } from '@goodboy/types';
import { upsertWorkspaceProfile } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import type { LatestOnly } from '../../runtime/state-writes/latestOnly';
import { announceWorkspaceChange } from '../settings/announceWorkspaceChange';
import type { GetFn, SetFn } from './types';

type Input = {
  readonly workspaceId: WorkspaceId;
  readonly profile: WorkspaceProfile;
};

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly reads: LatestOnly;
};

export const updateWorkspaceProfile = ({ set, get, reads }: Deps) => {
  return async ({ workspaceId, profile }: Input): Promise<Workspace> => {
    const workspace = get().workspaces.find((candidate) => candidate.id === workspaceId);
    if (workspace === undefined) {
      throw new Error(`workspace not found: ${workspaceId}`);
    }
    await upsertWorkspaceProfile({ db: tauriDatabase, workspaceId, profile });
    set((state) => ({
      workspaces: state.workspaces.map((candidate) =>
        candidate.id === workspaceId ? { ...candidate, profile } : candidate,
      ),
    }));
    reads.cancel({ key: workspaceId });
    announceWorkspaceChange({ get, workspaceId, key: 'profile' });
    return { ...workspace, profile };
  };
};
