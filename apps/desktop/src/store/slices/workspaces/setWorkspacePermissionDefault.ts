import {
  FAIL_CLOSED_PERMISSION_MODE,
  type ClaudePermissionMode,
  type IsoDateTime,
  type Workspace,
  type WorkspaceId,
} from '@goodboy/types';
import { setWorkspacePermissionDefault as setWorkspacePermissionDefaultRow } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { announceWorkspaceChange } from '../settings/announceWorkspaceChange';
import type { LatestOnly } from '../../runtime/state-writes/latestOnly';
import type { GetFn, SetFn } from './types';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly reads: LatestOnly;
};

type Input = {
  readonly workspaceId: WorkspaceId;
  readonly mode: ClaudePermissionMode;
};

export const setWorkspacePermissionDefault = ({ set, get, reads }: Deps) => {
  return async ({ workspaceId, mode }: Input): Promise<Workspace> => {
    const workspace = get().workspaces.find((candidate) => candidate.id === workspaceId);
    if (workspace == null) {
      throw new Error(`workspace not found: ${workspaceId}`);
    }
    if ((workspace.defaultPermissionMode ?? FAIL_CLOSED_PERMISSION_MODE) === mode) {
      return workspace;
    }

    await setWorkspacePermissionDefaultRow({ db: tauriDatabase, id: workspaceId, mode });
    reads.cancel({ key: workspaceId });

    const saved = {
      defaultPermissionMode: mode,
      updatedAt: new Date().toISOString() as IsoDateTime,
    };
    set((state) => ({
      workspaces: state.workspaces.map((candidate) =>
        candidate.id === workspaceId ? { ...candidate, ...saved } : candidate,
      ),
    }));
    announceWorkspaceChange({ get, workspaceId, key: 'permissionDefault' });
    return { ...workspace, ...saved };
  };
};
