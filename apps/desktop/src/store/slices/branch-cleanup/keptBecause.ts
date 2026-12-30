import type { BranchMergeState } from '../../../features/worktree/worktree';
import type { BranchCleanupError } from '../../../features/worktree/branchCleanup';
import { COMMITS_ON_NO_BRANCH_REASON } from '../../../features/worktree/commitsOnNoBranchReason';
import { IGNORED_FILES_REASON } from '../../../features/worktree/ignoredFilesReason';
import { pluralize } from '../../../shared/utils/pluralize';
import { computerWord } from '../../../shared/platform/computerWord';

type MergeParams = {
  readonly branch: string;
  readonly state: BranchMergeState;
};

const commits = (count: number): string => pluralize(count, 'new commit');

export const keptBecauseOfMerge = ({ branch, state }: MergeParams): string | null => {
  switch (state.kind) {
    case 'merged-via-merge':
    case 'merged-via-rebase':
    case 'merged-via-pr':
    case 'no-own-commits':
      return null;
    case 'merged-then':
      return `Kept ${branch}: ${commits(state.newCommits)} after the merge.`;
    case 'not-merged':
      return `Kept ${branch}: ${pluralize(state.ahead, 'commit')} not in the base branch.`;
    case 'protected':
      return `Kept ${branch}: it is a protected branch.`;
    case 'unknown':
      return `Kept ${branch}: couldn't check the merge.`;
  }
};

type ErrorParams = {
  readonly branch: string;
  readonly error: BranchCleanupError | null;
};

export const keptBecauseOfError = ({ branch, error }: ErrorParams): string => {
  switch (error?.kind) {
    case 'sha-moved':
      return `Kept ${branch}: it moved during the check.`;
    case 'held-by-worktree':
      return `Kept ${branch}: another worktree has it checked out. Remove that worktree first.`;
    case 'branch-missing':
      return `Kept ${branch}: it is already gone on this ${computerWord()}.`;
    default:
      return `Kept ${branch}: git refused to delete it.`;
  }
};

export const keptBecauseNotCreated = ({ branch }: { readonly branch: string }): string =>
  `Kept ${branch}: it isn't one of the branches a session made here.`;

const DIRTY_REASONS: ReadonlyArray<string> = [
  'staged-changes',
  'unstaged-changes',
  'untracked-files',
  'unmerged-conflicts',
  'operation-in-progress',
];

type FolderParams = {
  readonly branch: string;
  readonly reason: string | null;
  readonly ignoredFiles?: string | null;
};

const hasDirtyReason = ({ reason }: { readonly reason: string }): boolean =>
  DIRTY_REASONS.some((dirty) => reason.includes(dirty));

export const keptBecauseFolder = ({
  branch,
  reason,
  ignoredFiles = null,
}: FolderParams): string => {
  if (reason === null) {
    return `Kept ${branch}: its folder couldn't be removed.`;
  }
  if (hasDirtyReason({ reason })) {
    return `Kept ${branch}: its worktree has uncommitted changes. Remove the worktree first.`;
  }
  if (reason.includes(IGNORED_FILES_REASON)) {
    const files = ignoredFiles === null ? '' : `, ${ignoredFiles}`;
    return `Kept ${branch}: its worktree has files git ignores that exist only there${files}. Copy them out or remove the worktree first.`;
  }
  if (reason.includes(COMMITS_ON_NO_BRANCH_REASON)) {
    return `Kept ${branch}: its worktree has commits on no branch. Make a branch of them first.`;
  }
  return `Kept ${branch}: ${reason}`;
};

type InUseParams = {
  readonly branch: string;
};

export const keptBecauseInUse = ({ branch }: InUseParams): string =>
  `Kept ${branch}: an agent still works in its folder.`;
