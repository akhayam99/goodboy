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
  readonly isBlocked: boolean;
};

export const dockBranchesOf = ({ mounts, statuses }: Params): ReadonlyArray<DockBranch> =>
  mounts.flatMap((mount) => {
    const { worktreePath } = mount;
    if (worktreePath === null) {
      return [];
    }
    const changes = dockChangesOf({ status: statuses.get(worktreePath) });
    if (changes === null) {
      return [];
    }
    return [
      {
        mountId: mount.mountId,
        worktreePath,
        branch: mount.branch ?? mount.mountName,
        sentence: changes.sentence,
        isBlocked: changes.isBlocked,
      },
    ];
  });
