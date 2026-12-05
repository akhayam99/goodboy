import type { WorktreeRestoreRefusal } from '../../../features/worktree/worktree';

export const RESTORE_REFUSAL_COPY = {
  'outside-worktree-folder': 'the path is outside the Goodboy worktree folder',
  'path-taken': 'a folder already exists there',
  'branch-missing': 'its branch no longer exists',
  'branch-in-use': 'its branch is checked out in another folder',
  'trash-missing': 'the copy is no longer in the Trash',
} as const satisfies Record<WorktreeRestoreRefusal, string>;
