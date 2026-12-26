import type { WorktreeStatus } from '@goodboy/types';
import { STORY_BRANCH } from './storyBranch';
import { storyStatusOf } from './storyStatusOf';
import { storyWorktreePathOf } from './storyWorktreePathOf';

const PAYMENTS_ROOT = '~/code/harborline/payments-api';

export const LEDGER_ROOT = '~/code/harborline/ledger-core';

export const STORY_WORKTREES: ReadonlyMap<string, WorktreeStatus> = new Map([
  [
    storyWorktreePathOf({ rootPath: PAYMENTS_ROOT, branch: STORY_BRANCH }),
    storyStatusOf({ branch: STORY_BRANCH, head: 'a41c9e2b7d3' }),
  ],
  [
    storyWorktreePathOf({ rootPath: LEDGER_ROOT, branch: 'main' }),
    storyStatusOf({ branch: 'main', head: '5be02d71c94' }),
  ],
]);
