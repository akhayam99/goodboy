import { GitMerge } from '@goodboy/ui/icons';
import { countNoun } from '../../../shared/utils/countNoun';
import type { ActionDefinition } from '../types';
import type { DiffFacts } from './diff';
import { folderBlockedReasonOf } from './folderBlockedReasonOf';
import { rebaseMount } from './gitRuns';

export const RESOLVE_CONFLICTS_ACTION: ActionDefinition<DiffFacts> = {
  id: 'diff.resolveConflicts',
  label: ({ facts }) =>
    facts.rebaseConflicts > 0
      ? `Resolve ${countNoun({ count: facts.rebaseConflicts, one: 'conflict' })}`
      : 'Resolve the conflicts',
  icon: GitMerge,
  group: 'act',
  when: ({ facts }) =>
    (facts.rebaseConflicts > 0 || facts.hasHostConflict === true) &&
    facts.pr !== 'merged' &&
    !facts.isRebasing &&
    facts.worktreePath !== null &&
    facts.isLeadPushing !== true,
  blockedReason: folderBlockedReasonOf,
  isBusy: ({ facts }) => facts.isRebaseRunning === true,
  slot: () => 'primary',
  pendingLabel: () => 'Reading the conflicts…',
  doneLabel: ({ facts }) => `Rebased on ${facts.baseBranch}.`,
  run: ({ facts, env }) =>
    rebaseMount({
      env,
      sessionId: facts.sessionId,
      mountId: facts.mountId,
      worktreePath: facts.worktreePath ?? '',
      baseBranch: facts.mountBaseBranch,
    }),
};
