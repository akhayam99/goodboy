import type { OrphanWorktree } from '../../../features/worktree/worktree';

import { folderWritesInitialState, type FolderWritesState } from '../folder-writes/state';

export type WorktreesState = FolderWritesState & {
  readonly orphanWorktrees: Readonly<Record<string, ReadonlyArray<OrphanWorktree>>>;
};

export const worktreesInitialState: WorktreesState = {
  ...folderWritesInitialState,
  orphanWorktrees: {},
};
