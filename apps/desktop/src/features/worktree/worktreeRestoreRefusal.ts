export type WorktreeRestoreRefusal =
  | 'outside-worktree-folder'
  | 'path-taken'
  | 'branch-missing'
  | 'branch-in-use'
  | 'trash-missing'
  | 'place-away';
