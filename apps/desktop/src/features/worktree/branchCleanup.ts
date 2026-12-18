import { CommandError, invokeCommand } from '../../shared/lib/invokeCommand';
import type { ProjectId, WorkspaceId } from '@goodboy/types';
import type { BranchMergeState } from './worktree';

export type BranchCleanupError =
  | { readonly kind: 'repo-not-found' }
  | { readonly kind: 'branch-missing' }
  | { readonly kind: 'sha-moved'; readonly actual: string }
  | { readonly kind: 'held-by-worktree'; readonly path: string }
  | { readonly kind: 'branch-exists' }
  | { readonly kind: 'git'; readonly message: string };

export type BranchDeleteOutcome = {
  readonly keepRef: string;
  readonly deletedOnOrigin: boolean;
  readonly originError: string | null;
};

export type BranchRestoreOutcome = {
  readonly pushedToOrigin: boolean;
  readonly originError: string | null;
};

type BranchDeleteArgs = {
  readonly repoRoot: string;
  readonly branch: string;
  readonly expectedSha: string;
  readonly alsoOrigin: boolean;
  readonly originLeaseSha?: string;
  readonly workspaceId?: WorkspaceId;
  readonly projectId?: ProjectId;
};

export const deleteBranchChecked = async (args: BranchDeleteArgs): Promise<BranchDeleteOutcome> =>
  invokeCommand<BranchDeleteOutcome>('branch_delete_checked', { args });

type BranchRestoreArgs = {
  readonly repoRoot: string;
  readonly branch: string;
  readonly sha: string;
  readonly keepRef: string;
  readonly pushToOrigin: boolean;
  readonly workspaceId?: WorkspaceId;
  readonly projectId?: ProjectId;
};

export const restoreDeletedBranch = async (
  args: BranchRestoreArgs,
): Promise<BranchRestoreOutcome> => invokeCommand<BranchRestoreOutcome>('branch_restore', { args });

type BranchForgetArgs = {
  readonly repoRoot: string;
  readonly keepRef: string;
  readonly sha: string;
};

export const forgetDeletedBranchRef = async (args: BranchForgetArgs): Promise<void> =>
  invokeCommand<void>('branch_forget_deleted', { args });

type BranchRenameArgs = {
  readonly repoRoot: string;
  readonly from: string;
  readonly to: string;
};

export const renameBranchChecked = async ({
  repoRoot,
  from,
  to,
}: BranchRenameArgs): Promise<void> =>
  invokeCommand<void>('branch_rename_checked', { args: { repoRoot, from, to } });

type BranchHeadShaArgs = {
  readonly repoRoot: string;
  readonly branch: string;
};

export const branchHeadSha = async ({
  repoRoot,
  branch,
}: BranchHeadShaArgs): Promise<string | null> =>
  invokeCommand<string | null>('branch_head_sha', { repoRoot, branch });

const BRANCH_CLEANUP_ERROR_KINDS: ReadonlySet<string> = new Set([
  'repo-not-found',
  'branch-missing',
  'sha-moved',
  'held-by-worktree',
  'branch-exists',
  'git',
]);

const wireShapeOf = (error: unknown): unknown =>
  error instanceof CommandError && error.cause !== undefined ? error.cause : error;

export const asBranchCleanupError = (error: unknown): BranchCleanupError | null => {
  const wire = wireShapeOf(error);
  if (typeof wire !== 'object' || wire === null || !('kind' in wire)) {
    return null;
  }
  const kind = (wire as { readonly kind: unknown }).kind;
  return typeof kind === 'string' && BRANCH_CLEANUP_ERROR_KINDS.has(kind)
    ? (wire as BranchCleanupError)
    : null;
};

export type BranchLocation = 'on-origin' | 'local-only' | 'gone-on-origin';

export type ProjectBranch = {
  readonly name: string;
  readonly sha: string;
  readonly authorEmail: string | null;
  readonly lastCommitAt: number | null;
  readonly location: BranchLocation;
  readonly mergeState: BranchMergeState;
  readonly isSafeToDelete: boolean;
  readonly behind: number | null;
};

export type ProjectBranchScan = {
  readonly userEmail: string | null;
  readonly branches: ReadonlyArray<ProjectBranch>;
};

type ProjectBranchesArgs = {
  readonly repoRoot: string;
  readonly base: string | null;
  readonly mergedHeads?: Readonly<Record<string, string>>;
};

export const listProjectBranches = async ({
  repoRoot,
  base,
  mergedHeads = {},
}: ProjectBranchesArgs): Promise<ProjectBranchScan> =>
  invokeCommand<ProjectBranchScan>('project_branches', { repoRoot, base, mergedHeads });
