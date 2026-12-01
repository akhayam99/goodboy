import type { MountId, SessionProjectMount, WorktreeStatus } from '@goodboy/types';
import { dockChangesOf } from './dockChangesOf';

type Params = {
  readonly mounts: ReadonlyArray<SessionProjectMount>;
  readonly statuses: ReadonlyMap<string, WorktreeStatus>;
};

export type DockBranch = {
  readonly mountId: MountId;
  readonly worktreePath: string;
  readonly branch: string;
  readonly sentence: string;
  readonly hasConflicts: boolean;
};

export const dockBranchesOf = ({ mounts, statuses }: Params): ReadonlyArray<DockBranch> =>
  mounts.flatMap((mount) => {
    const { worktreePath } = mount;
    const changes = dockChangesOf({ status: statuses.get(worktreePath) });
    if (changes === null) {
      return [];
    }
    return [
      {
        mountId: mount.mountId,
        worktreePath,
        branch: mount.branch,
        sentence: changes.sentence,
        hasConflicts: changes.hasConflicts,
      },
    ];
  });
