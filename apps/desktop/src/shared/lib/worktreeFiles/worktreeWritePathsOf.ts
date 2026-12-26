const WRITER_COMMANDS: ReadonlySet<string> = new Set([
  'worktree_lead_edit_apply',
  'worktree_lead_edit_undo',
  'worktree_integrate_candidate',
  'worktree_quarantine_candidate',
  'worktree_split_candidates',
  'worktree_start_rebase',
  'worktree_continue_rebase',
  'worktree_abort_rebase',
  'worktree_change_branch',
  'worktree_use_remote_commits',
  'worktree_sync_branch_ref',
  'worktree_carry_into',
  'worktree_commit_files',
  'worktree_undo_commit',
  'worktree_undo_candidate',
  'worktree_restore_file',
  'worktree_put_back_file',
  'history_plan_run',
  'history_plan_apply',
  'history_restore',
  'history_live_edit',
  'checkout_fast_forward',
  'checkout_update_base',
  'file_versions_restore',
  'bootstrap_apply',
]);

const PATH_KEYS: ReadonlyArray<string> = ['worktreePath', 'checkoutPath', 'sessionDir'];

const MAX_DEPTH = 5;

type CollectParams = {
  readonly value: unknown;
  readonly depth: number;
  readonly found: Set<string>;
};

const collect = ({ value, depth, found }: CollectParams): void => {
  if (depth > MAX_DEPTH || typeof value !== 'object' || value === null) {
    return;
  }
  Object.entries(value).forEach(([key, child]) => {
    if (typeof child === 'string' && child !== '' && PATH_KEYS.includes(key)) {
      found.add(child);
      return;
    }
    collect({ value: child, depth: depth + 1, found });
  });
};

type Params = {
  readonly command: string;
  readonly args: unknown;
};

export const worktreeWritePathsOf = ({ command, args }: Params): ReadonlyArray<string> => {
  if (!WRITER_COMMANDS.has(command)) {
    return [];
  }
  const found = new Set<string>();
  collect({ value: args, depth: 0, found });
  return Array.from(found);
};
