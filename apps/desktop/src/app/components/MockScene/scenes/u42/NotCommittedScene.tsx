import { useEffect, useState } from 'react';
import type { WorktreeStatus } from '@goodboy/types';
import type { UncommittedFiles } from '../../../../../features/worktree/uncommittedFiles';
import { useAppStore } from '../../../../../store';
import { BRAND_SESSION } from '../brand/canon';
import {
  CTX_PAYMENTS_MOUNT_ID,
  CTX_SESSION,
  CTX_SESSION_ID,
  seedContextBase,
} from '../brand/contextBase';
import { CTX_STATUS_UNPUSHED } from '../brand/contextBranch';
import { CTX_PATCH } from '../brand/contextDiffPatch';
import { DiffStage, handlersFor } from '../brand/DiffStage';
import type { FakeHandlers } from '../brand/fakeTauri';
import { ShellFrame } from '../shellChrome';

type Props = {
  readonly isRefused?: boolean;
};

const LOCK_PATH = 'pnpm-lock.yaml';
const LOCK_CONTENT = '100644:5d2e8b1f0c4a97e36b28d51c7f09e4a3b6d8c215';

const STATUS: WorktreeStatus = {
  ...CTX_STATUS_UNPUSHED,
  workingTree: { kind: 'known', staged: 0, unstaged: 1, untracked: 0, unmerged: 0, changed: 1 },
};

const FILES: UncommittedFiles = {
  branch: BRAND_SESSION.branch,
  head: '4c1d2e3f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d',
  files: [{ path: LOCK_PATH, isUntracked: false, content: LOCK_CONTENT }],
  isMidOperation: false,
};

const HOOK_OUTPUT = [
  'husky - pre-commit hook',
  'src/ledger/postCredit.ts',
  "  12:7  error  'amount' is assigned a value but never used  no-unused-vars",
  '1 problem (1 error, 0 warnings)',
].join('\n');

const handlersOf = ({ isRefused = false }: Props): FakeHandlers => ({
  ...handlersFor(CTX_PATCH),
  worktree_status: () => STATUS,
  worktree_uncommitted_files: () => FILES,
  worktree_commit_files: () => ({
    kind: 'done',
    outcome: isRefused
      ? { kind: 'refused', output: HOOK_OUTPUT }
      : { kind: 'committed', sha: '7c41e0a9b8c7d6e5f4a3b2c1d0e9f8a7b6c5d4e3' },
  }),
});

const HOLD_MS = 60_000;

export const NotCommittedScene = ({ isRefused = false }: Props) => {
  const [handlers] = useState(() => handlersOf({ isRefused }));
  const [isReady, setIsReady] = useState(false);
  useEffect(() => {
    seedContextBase({ lens: 'branch' });
    useAppStore.setState({
      branchTab: { [CTX_SESSION_ID]: 'files' },
      branchThreadId: {},
      diffFocus: {},
      diffComments: { [CTX_SESSION_ID]: [] },
      loadDiffComments: async () => undefined,
      sessionPhaseRuns: { [CTX_SESSION_ID]: [] },
      commitPanelMountId: CTX_PAYMENTS_MOUNT_ID,
      mountRestoredFiles: {
        [CTX_PAYMENTS_MOUNT_ID]: [{ path: LOCK_PATH, base: 'main', content: LOCK_CONTENT }],
      },
    });
    setIsReady(true);
  }, []);
  return isReady ? (
    <ShellFrame
      session={CTX_SESSION}
      main={<DiffStage handlers={handlers} centerNote={false} holdMs={HOLD_MS} />}
    />
  ) : null;
};
