import type { WorktreeStatus } from '@goodboy/types';
import type { FileRestoreOutcome } from '../../../../../features/worktree/restoreFile';
import type { UncommittedFiles } from '../../../../../features/worktree/uncommittedFiles';
import { BRAND_SESSION } from '../brand/canon';
import { CTX_STATUS_UNPUSHED } from '../brand/contextBranch';
import { BRANCH_FILES_PATCH } from '../brand/contextDiffPatch';
import { handlersFor } from '../brand/DiffStage';
import type { FakeHandlers } from '../brand/fakeTauri';

export const LOCK_PATH = 'pnpm-lock.yaml';
const LOCK_OID = '5d2e8b1f0c4a97e36b28d51c7f09e4a3b6d8c215';
export const LOCK_CONTENT = `100644:${LOCK_OID}`;

const VERSIONS: FileRestoreOutcome = {
  kind: 'restored',
  before: { oid: '8e4b7d0c1a2f3e4d5c6b7a8990f1e2d3c4b5a697', mode: '100644' },
  after: { oid: LOCK_OID, mode: '100644' },
};

const HOOK_OUTPUT = [
  'husky - pre-commit hook',
  'src/ledger/postCredit.ts',
  "  12:7  error  'amount' is assigned a value but never used  no-unused-vars",
  '1 problem (1 error, 0 warnings)',
].join('\n');

const PATCH_WITHOUT_LOCK = BRANCH_FILES_PATCH.split(/^(?=diff --git )/m)
  .filter((file) => !file.startsWith(`diff --git a/${LOCK_PATH} `))
  .join('');

type StatusParams = {
  readonly changed: number;
};

const statusOf = ({ changed }: StatusParams): WorktreeStatus => ({
  ...CTX_STATUS_UNPUSHED,
  workingTree: { kind: 'known', staged: 0, unstaged: changed, untracked: 0, unmerged: 0, changed },
});

type Params = {
  readonly isRestored: boolean;
  readonly isRefused: boolean;
};

export const folderWritesHandlers = ({ isRestored, isRefused }: Params): FakeHandlers => {
  const folder = { isRestored, isCommitted: false };
  const isOpen = (): boolean => folder.isRestored && !folder.isCommitted;
  const filesNow = (): UncommittedFiles => ({
    branch: BRAND_SESSION.branch,
    head: '4c1d2e3f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d',
    files: isOpen() ? [{ path: LOCK_PATH, isUntracked: false, content: LOCK_CONTENT }] : [],
    isMidOperation: false,
  });
  return {
    ...handlersFor(BRANCH_FILES_PATCH),
    'plugin:event|listen': () => new Promise<never>(() => undefined),
    worktree_diff: () => (folder.isRestored ? PATCH_WITHOUT_LOCK : BRANCH_FILES_PATCH),
    worktree_status: () => statusOf({ changed: isOpen() ? 1 : 0 }),
    worktree_uncommitted_files: filesNow,
    worktree_restore_file: () => {
      folder.isRestored = true;
      return { kind: 'done', outcome: VERSIONS };
    },
    worktree_put_back_file: () => {
      folder.isRestored = false;
      return { kind: 'done', outcome: VERSIONS };
    },
    worktree_commit_files: () => {
      if (isRefused) {
        return { kind: 'done', outcome: { kind: 'refused', output: HOOK_OUTPUT } };
      }
      folder.isCommitted = true;
      return {
        kind: 'done',
        outcome: { kind: 'committed', sha: '7c41e0a9b8c7d6e5f4a3b2c1d0e9f8a7b6c5d4e3' },
      };
    },
    worktree_undo_commit: () => {
      folder.isCommitted = false;
      return { kind: 'done', outcome: { kind: 'undone' } };
    },
  };
};
