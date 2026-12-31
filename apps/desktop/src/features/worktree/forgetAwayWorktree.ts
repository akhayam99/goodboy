import type { WorktreeRemovalResult } from '@goodboy/types';
import { invokeCommand } from '../../shared/lib/invokeCommand';

type Params = {
  readonly repoPath: string;
  readonly path: string;
};

export const forgetAwayWorktree = async ({
  repoPath,
  path,
}: Params): Promise<WorktreeRemovalResult> =>
  invokeCommand<WorktreeRemovalResult>('worktree_folder_remove', {
    repoPath,
    path,
    isForgetting: true,
  });
