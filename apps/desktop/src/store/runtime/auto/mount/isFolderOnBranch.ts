import type { SessionMountView, SessionProjectMount } from '@goodboy/types';
import { worktreeStatus } from '../../../../features/worktree/worktree';
import { diskBranchOf } from './diskBranchOf';

type Params = {
  readonly folder: Pick<
    SessionMountView | SessionProjectMount,
    'worktreePath' | 'isAttached' | 'branch'
  >;
};

export const isFolderOnBranch = async ({ folder }: Params): Promise<boolean> => {
  const { worktreePath, branch, isAttached = true } = folder;
  if (worktreePath === null || !isAttached) {
    return true;
  }
  const onDisk = await diskBranchOf({
    view: { worktreePath, isAttached },
    readStatus: worktreeStatus,
  });
  return onDisk === branch;
};
