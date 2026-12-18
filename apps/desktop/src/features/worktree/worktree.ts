import { invokeCommand } from '../../shared/lib/invokeCommand';
import type { IntegrateCandidateParams, IntegratedWorktreeCandidate } from './integrateTypes';
import type {
  BranchCommit,
  SessionId,
  WorkspaceId,
  WorktreeDetachAssessment,
  WorktreeDirectorySize,
  WorktreeDiffScope,
  WorktreeInspection,
  WorktreeRemovalMode,
  WorktreeRemovalReason,
  WorktreeRemovalResult,
  WorktreeStatus,
} from '@goodboy/types';

export type CreatedWorktree = {
  readonly worktreePath: string;
  readonly branchName: string;
  readonly slug: string;
  readonly reused: boolean;
  readonly trackedRemote?: boolean;
};

export type CreateWorktreeArgs = {
  readonly repoPath: string;
  readonly branchName: string;
  readonly parentDir?: string;
  readonly existingBranch?: string;
  readonly fallbackRef?: string;
  readonly baseBranch?: string;
  readonly dirName?: string;
};

export const createWorktree = async (args: CreateWorktreeArgs): Promise<CreatedWorktree> => {
  return invokeCommand<CreatedWorktree>('worktree_create', { args });
};

type QuarantineCandidateParams = {
  readonly worktreePath: string;
  readonly candidateId: string;
  readonly baseSha: string;
  readonly stack?: boolean;
  readonly shouldKeepUncommitted?: boolean;
};

export type QuarantinedCandidate = {
  readonly sha: string | null;
  readonly baseSha: string;
};

export const integrateWorktreeCandidate = async (
  args: IntegrateCandidateParams,
): Promise<IntegratedWorktreeCandidate> =>
  invokeCommand<IntegratedWorktreeCandidate>('worktree_integrate_candidate', { args });

export const quarantineWorktreeCandidate = async (
  args: QuarantineCandidateParams,
): Promise<QuarantinedCandidate> =>
  invokeCommand<QuarantinedCandidate>('worktree_quarantine_candidate', { args });

type SplitCandidatesParams = {
  readonly worktreePath: string;
  readonly baseSha: string;
  readonly picks: ReadonlyArray<{ readonly candidateId: string; readonly commitSha: string }>;
  readonly stack?: boolean;
};

export type SplitCandidate = {
  readonly candidateId: string;
  readonly sha: string | null;
};

export const splitWorktreeCandidates = async (
  args: SplitCandidatesParams,
): Promise<ReadonlyArray<SplitCandidate>> =>
  invokeCommand<ReadonlyArray<SplitCandidate>>('worktree_split_candidates', { args });

export type ResolveCopy = {
  readonly copyPath: string;
  readonly base: string;
};

export const prepareResolveCopy = async (args: {
  readonly worktreePath: string;
  readonly attemptId: string;
  readonly startSha?: string;
  readonly shouldCarryWorkingTree?: boolean;
}): Promise<ResolveCopy> => invokeCommand<ResolveCopy>('resolve_copy_prepare', { args });

export type WorktreeWriterLease = {
  readonly path: string;
  readonly holder: string | null;
  readonly token: string | null;
  readonly runId: string | null;
  readonly isGranted: boolean;
  readonly hasExited: boolean;
  readonly waiting: ReadonlyArray<string>;
};

export type WorktreeWriterParams = {
  readonly path: string;
  readonly holder: string;
};

const freeLease = ({ path }: { readonly path: string }): WorktreeWriterLease => ({
  path,
  holder: null,
  token: null,
  runId: null,
  isGranted: false,
  hasExited: false,
  waiting: [],
});

const deniedLease = ({ path, holder }: WorktreeWriterParams): WorktreeWriterLease => ({
  path,
  holder,
  token: null,
  runId: null,
  isGranted: false,
  hasExited: false,
  waiting: [],
});

const grantedTokens = new Map<string, string>();

const tokenKey = ({ path, holder }: WorktreeWriterParams): string => `${path}\x00${holder}`;

export const holdsWorktreeWriter = ({ path, holder }: WorktreeWriterParams): boolean =>
  grantedTokens.has(tokenKey({ path, holder }));

export const acquireWorktreeWriter = async ({
  path,
  holder,
}: WorktreeWriterParams): Promise<WorktreeWriterLease> => {
  const key = tokenKey({ path, holder });
  const lease = await invokeCommand<WorktreeWriterLease>('worktree_writer_acquire', {
    path,
    holder,
    token: grantedTokens.get(key) ?? null,
  }).catch(() => deniedLease({ path, holder }));
  if (lease.isGranted && lease.token !== null) {
    grantedTokens.set(key, lease.token);
  } else {
    grantedTokens.delete(key);
  }
  return lease;
};

export const releaseWorktreeWriter = async ({
  path,
  holder,
}: WorktreeWriterParams): Promise<WorktreeWriterLease> => {
  const key = tokenKey({ path, holder });
  const token = grantedTokens.get(key);
  if (token === undefined) {
    return freeLease({ path });
  }
  grantedTokens.delete(key);
  return invokeCommand<WorktreeWriterLease>('worktree_writer_release', {
    path,
    holder,
    token,
  }).catch(() => freeLease({ path }));
};

export const cancelWorktreeWriter = async ({
  path,
  holder,
}: WorktreeWriterParams): Promise<WorktreeWriterLease> => {
  grantedTokens.delete(tokenKey({ path, holder }));
  return invokeCommand<WorktreeWriterLease>('worktree_writer_cancel', { path, holder }).catch(() =>
    freeLease({ path }),
  );
};

export const abandonWorktreeWriter = async ({
  path,
  holder,
}: WorktreeWriterParams): Promise<WorktreeWriterLease> => {
  grantedTokens.delete(tokenKey({ path, holder }));
  return invokeCommand<WorktreeWriterLease>('worktree_writer_abandon', { path, holder }).catch(() =>
    freeLease({ path }),
  );
};

export type WriteSetEntry = {
  readonly path: string;
  readonly token: string | null;
};

export type WriteSetLease = {
  readonly isGranted: boolean;
  readonly entries: ReadonlyArray<WriteSetEntry>;
  readonly blockedPath: string | null;
  readonly blockedBy: string | null;
};

export type AcquireWriteSetParams = {
  readonly paths: ReadonlyArray<string>;
  readonly holder: string;
};

export const acquireWriteSet = async ({
  paths,
  holder,
}: AcquireWriteSetParams): Promise<WriteSetLease> =>
  invokeCommand<WriteSetLease>('worktree_write_set_acquire', { paths, holder });

export type ReleaseWriteSetParams = {
  readonly entries: ReadonlyArray<WriteSetEntry>;
  readonly holder: string;
};

export const releaseWriteSet = async ({
  entries,
  holder,
}: ReleaseWriteSetParams): Promise<ReadonlyArray<string>> =>
  invokeCommand<ReadonlyArray<string>>('worktree_write_set_release', { entries, holder });

export const worktreeWriterStatus = async ({
  path,
}: {
  readonly path: string;
}): Promise<WorktreeWriterLease> => {
  return invokeCommand<WorktreeWriterLease>('worktree_writer_status', { path }).catch(() =>
    freeLease({ path }),
  );
};

type RemoveSessionDirectoryParams = {
  readonly sessionId: SessionId;
  readonly path: string;
};

export const removeSessionDirectory = async ({
  sessionId,
  path,
}: RemoveSessionDirectoryParams): Promise<void> => {
  await invokeCommand('session_dir_remove', { args: { sessionId, path } });
};

type SessionDirExistsParams = {
  readonly path: string;
};

export const sessionDirExists = async ({ path }: SessionDirExistsParams): Promise<boolean> => {
  return invokeCommand<boolean>('session_dir_exists', { path });
};

type ScratchDirParams = {
  readonly sessionId: SessionId;
};

export const scratchDirPrepare = async ({ sessionId }: ScratchDirParams): Promise<string> => {
  return invokeCommand<string>('scratch_dir_prepare', { sessionId });
};

export const scratchDirRemove = async ({ sessionId }: ScratchDirParams): Promise<void> => {
  await invokeCommand('scratch_dir_remove', { sessionId });
};

type WorktreePathParams = {
  readonly repoPath: string;
  readonly worktreePath: string;
};

export const inspectWorktree = async ({
  repoPath,
  worktreePath,
}: WorktreePathParams): Promise<WorktreeInspection> => {
  return invokeCommand<WorktreeInspection>('worktree_inspect', { repoPath, worktreePath });
};

type RemoveWorktreeCheckedParams = WorktreePathParams & {
  readonly mode: WorktreeRemovalMode;
};

export const removeWorktreeChecked = async ({
  repoPath,
  worktreePath,
  mode,
}: RemoveWorktreeCheckedParams): Promise<WorktreeRemovalResult> => {
  return invokeCommand<WorktreeRemovalResult>('worktree_remove_checked', {
    repoPath,
    worktreePath,
    mode,
  });
};

type DetachAssessmentParams = {
  readonly worktreePath: string;
  readonly baseBranch: string | null;
};

export const worktreeDetachAssessment = async ({
  worktreePath,
  baseBranch,
}: DetachAssessmentParams): Promise<WorktreeDetachAssessment> => {
  return invokeCommand<WorktreeDetachAssessment>('worktree_detach_assessment', {
    worktreePath,
    baseBranch,
  });
};

export const gitCommonDirectory = async ({
  repoPath,
}: {
  readonly repoPath: string;
}): Promise<string | null> => {
  return invokeCommand<string | null>('worktree_git_common_dir', { repoPath });
};

type WorktreeGitDirectoryParams = {
  readonly worktreePath: string;
};

export const worktreeGitDirectory = async ({
  worktreePath,
}: WorktreeGitDirectoryParams): Promise<string | null> => {
  return invokeCommand<string | null>('worktree_git_dir', { worktreePath });
};

type WorktreeDirectorySizeParams = {
  readonly path: string;
};

export const worktreeDirectorySize = async ({
  path,
}: WorktreeDirectorySizeParams): Promise<WorktreeDirectorySize> => {
  return invokeCommand<WorktreeDirectorySize>('worktree_directory_size', { path });
};

type TidyRepoGoodboyDirParams = {
  readonly repoPath: string;
};

export const tidyRepoGoodboyDir = async ({ repoPath }: TidyRepoGoodboyDirParams): Promise<void> => {
  await invokeCommand('worktree_tidy_goodboy', { repoPath });
};

export type OrphanWorktree = {
  readonly path: string;
  readonly name: string;
  readonly isRegistered: boolean;
};

type ScanOrphanWorktreesParams = {
  readonly repoPath: string;
  readonly knownPaths: ReadonlyArray<string>;
};

export const scanOrphanWorktrees = async ({
  repoPath,
  knownPaths,
}: ScanOrphanWorktreesParams): Promise<ReadonlyArray<OrphanWorktree>> => {
  return invokeCommand<ReadonlyArray<OrphanWorktree>>('worktree_orphans', { repoPath, knownPaths });
};

type RemoveWorktreeFolderParams = {
  readonly repoPath: string;
  readonly path: string;
  readonly mode: WorktreeRemovalMode;
  readonly allowLocalCommits?: boolean;
};

export const removeWorktreeFolder = async ({
  repoPath,
  path,
  mode,
  allowLocalCommits = false,
}: RemoveWorktreeFolderParams): Promise<WorktreeRemovalResult> => {
  return invokeCommand<WorktreeRemovalResult>('worktree_folder_remove', {
    repoPath,
    path,
    mode,
    allowLocalCommits,
  });
};

type CarryStatus =
  | 'copied'
  | 'skipped-exists'
  | 'skipped-not-ignored'
  | 'skipped-large'
  | 'skipped-missing'
  | 'skipped-unsafe';

export type CarryOutcome = {
  readonly path: string;
  readonly status: CarryStatus;
  readonly isSecret: boolean;
};

export type CarryCandidate = {
  readonly path: string;
  readonly isDirectory: boolean;
  readonly isSecret: boolean;
  readonly sizeBytes: number | null;
  readonly isLarge: boolean;
};

export type SetupProposal = {
  readonly command: string;
  readonly source: string;
};

type CarryIntoParams = {
  readonly repoPath: string;
  readonly worktreePath: string;
  readonly paths: ReadonlyArray<string>;
};

export const carryIntoWorktree = async ({
  repoPath,
  worktreePath,
  paths,
}: CarryIntoParams): Promise<ReadonlyArray<CarryOutcome>> => {
  return invokeCommand<ReadonlyArray<CarryOutcome>>('worktree_carry_into', {
    repoPath,
    worktreePath,
    paths,
  });
};

type RepoParams = {
  readonly repoPath: string;
};

export const worktreeCarryCandidates = async ({
  repoPath,
}: RepoParams): Promise<ReadonlyArray<CarryCandidate>> => {
  return invokeCommand<ReadonlyArray<CarryCandidate>>('worktree_carry_candidates', { repoPath });
};

export const worktreeSetupProposal = async ({
  repoPath,
}: RepoParams): Promise<SetupProposal | null> => {
  const proposal = await invokeCommand<SetupProposal | null | undefined>(
    'worktree_setup_proposal',
    {
      repoPath,
    },
  );
  return proposal ?? null;
};

export type WorktreeRestoreRefusal =
  'outside-worktree-folder' | 'path-taken' | 'branch-missing' | 'branch-in-use' | 'trash-missing';

export type WorktreeRestoreResult =
  | { readonly kind: 'restored'; readonly path: string }
  | {
      readonly kind: 'refused';
      readonly path: string;
      readonly reason: WorktreeRestoreRefusal;
    };

type RestoreWorktreeFolderParams = {
  readonly repoPath: string;
  readonly path: string;
  readonly branch: string;
};

export const restoreWorktreeFolder = async ({
  repoPath,
  path,
  branch,
}: RestoreWorktreeFolderParams): Promise<WorktreeRestoreResult> => {
  return invokeCommand<WorktreeRestoreResult>('worktree_folder_restore', {
    repoPath,
    path,
    branch,
  });
};

type WorktreeFolderVerdict =
  'safe' | 'dirty' | 'writing' | 'operation' | 'not-tracked' | 'unavailable';

export type WorktreeFolderFacts = {
  readonly path: string;
  readonly exists: boolean;
  readonly isRegistered: boolean;
  readonly branch: string | null;
  readonly lastCommitAt: number | null;
  readonly localOnlyCommits: number | null;
  readonly changedFiles: number;
  readonly changedSample: string | null;
  readonly reasons: ReadonlyArray<WorktreeRemovalReason>;
  readonly verdict: WorktreeFolderVerdict;
};

type WorktreeFolderFactsRequest = {
  readonly repoRoot: string;
  readonly path: string;
};

type WorktreeFolderFactsParams = {
  readonly requests: ReadonlyArray<WorktreeFolderFactsRequest>;
};

export const worktreeFolderFacts = async ({
  requests,
}: WorktreeFolderFactsParams): Promise<ReadonlyArray<WorktreeFolderFacts>> => {
  if (requests.length === 0) {
    return [];
  }
  return invokeCommand<ReadonlyArray<WorktreeFolderFacts>>('worktree_folder_facts', { requests });
};

export type DiskFree = {
  readonly freeBytes: number | null;
  readonly totalBytes: number | null;
};

type DiskFreeParams = {
  readonly path: string;
};

export const diskFree = async ({ path }: DiskFreeParams): Promise<DiskFree> => {
  return invokeCommand<DiskFree>('disk_free', { path });
};

type WorktreeBaseParams = {
  readonly worktreePath: string;
  readonly baseBranch?: string | null;
};

export const worktreeDiff = async ({
  worktreePath,
  baseBranch,
}: WorktreeBaseParams): Promise<string> => {
  return invokeCommand<string>('worktree_diff', { worktreePath, baseBranch: baseBranch ?? null });
};

type WorktreeDiffFileParams = WorktreeBaseParams & {
  readonly path: string;
};

export const worktreeDiffFile = async ({
  worktreePath,
  path,
  baseBranch,
}: WorktreeDiffFileParams): Promise<string> => {
  return invokeCommand<string>('worktree_diff_file', {
    worktreePath,
    baseBranch: baseBranch ?? null,
    path,
  });
};

export const worktreeRemoteUrl = async (repoPath: string): Promise<string | null> => {
  return invokeCommand<string | null>('worktree_remote_url', { repoPath });
};

type ChangedEntryStatus = 'added' | 'modified' | 'deleted' | 'renamed';

export type ChangedEntry = {
  readonly path: string;
  readonly status: ChangedEntryStatus;
  readonly from: string | null;
};

export type ChangedFilesSummary = {
  readonly paths: ReadonlyArray<string>;
  readonly entries: ReadonlyArray<ChangedEntry>;
  readonly additions: number;
  readonly deletions: number;
  // Raw per-file numstat lines ("<adds>\t<dels>\t<path>", binary: "-\t-\t<path>")
  // for the same change set, including untracked files. Mirrored to the
  // `files_touched_numstat` context slot.
  readonly numstat: string;
};

export const worktreeChangedFiles = async ({
  worktreePath,
  baseBranch,
}: WorktreeBaseParams): Promise<ChangedFilesSummary> => {
  return invokeCommand<ChangedFilesSummary>('worktree_changed_files', {
    worktreePath,
    baseBranch: baseBranch ?? null,
  });
};

export type WorktreeSnapshot = {
  readonly head: string;
  readonly entries: ReadonlyArray<{ readonly path: string; readonly hash: string }>;
  readonly isPartial: boolean;
};

type WorktreeSnapshotParams = {
  readonly worktreePath: string;
};

export const worktreeSnapshot = async ({
  worktreePath,
}: WorktreeSnapshotParams): Promise<WorktreeSnapshot> => {
  return invokeCommand<WorktreeSnapshot>('worktree_snapshot', { worktreePath });
};

export type TurnBefore = {
  readonly head: string;
  readonly entries: ReadonlyArray<{ readonly path: string; readonly hash: string }>;
};

export type WorktreeTurnFiles = {
  readonly own: ReadonlyArray<{
    readonly path: string;
    readonly status: 'added' | 'modified' | 'deleted';
    readonly additions: number | null;
    readonly deletions: number | null;
  }>;
  readonly fromBase: ReadonlyArray<string>;
  readonly isPartial: boolean;
};

type WorktreeTurnFilesParams = {
  readonly worktreePath: string;
  readonly before: TurnBefore;
  readonly baseBranch: string | null;
};

export const worktreeTurnFiles = async ({
  worktreePath,
  before,
  baseBranch,
}: WorktreeTurnFilesParams): Promise<WorktreeTurnFiles> => {
  return invokeCommand<WorktreeTurnFiles>('worktree_turn_files', {
    worktreePath,
    before,
    baseBranch,
  });
};

export const listBranchCommits = async (
  worktreePath: string,
  baseBranch: string | null = null,
): Promise<ReadonlyArray<BranchCommit>> =>
  invokeCommand('worktree_commits', { worktreePath, baseBranch });

export type IsAncestorParams = {
  readonly worktreePath: string;
  readonly sha: string;
  readonly head: string;
};

export const worktreeIsAncestor = async ({
  worktreePath,
  sha,
  head,
}: IsAncestorParams): Promise<boolean> => {
  return invokeCommand<boolean>('worktree_is_ancestor', { worktreePath, sha, head });
};

type AbortRebaseParams = {
  readonly worktreePath: string;
};

export const worktreeAbortRebase = async ({ worktreePath }: AbortRebaseParams): Promise<void> => {
  await invokeCommand<void>('worktree_abort_rebase', { worktreePath });
};

export type RebaseStep = { readonly isInProgress: boolean };

type StartRebaseParams = {
  readonly worktreePath: string;
  readonly onto: string;
  readonly branch: string;
};

export const worktreeStartRebase = async ({
  worktreePath,
  onto,
  branch,
}: StartRebaseParams): Promise<RebaseStep> =>
  invokeCommand<RebaseStep>('worktree_start_rebase', { worktreePath, onto, branch });

export const worktreeContinueRebase = async ({
  worktreePath,
}: AbortRebaseParams): Promise<RebaseStep> =>
  invokeCommand<RebaseStep>('worktree_continue_rebase', { worktreePath });

export type RebaseConflictFile = {
  readonly path: string;
  readonly hasMarkers: boolean;
  readonly isStageOnly: boolean;
};

export const worktreeRebaseConflicts = async ({
  worktreePath,
}: AbortRebaseParams): Promise<ReadonlyArray<RebaseConflictFile>> =>
  invokeCommand<ReadonlyArray<RebaseConflictFile>>('worktree_rebase_conflicts', { worktreePath });

export type RangeCommit = { readonly sha: string; readonly subject: string };

export type CommitRangeParams = {
  readonly worktreePath: string;
  readonly base: string;
  readonly head: string;
};

export const worktreeCommitRange = async ({
  worktreePath,
  base,
  head,
}: CommitRangeParams): Promise<ReadonlyArray<RangeCommit>> => {
  return invokeCommand<ReadonlyArray<RangeCommit>>('worktree_commit_range', {
    worktreePath,
    base,
    head,
  });
};

export type BlameLineParams = {
  readonly worktreePath: string;
  readonly path: string;
  readonly line: number;
};

export const worktreeBlameLine = async ({
  worktreePath,
  path,
  line,
}: BlameLineParams): Promise<string | null> => {
  return invokeCommand<string | null>('worktree_blame_line', { worktreePath, path, line });
};

export type RemoteHeadParams = { readonly worktreePath: string; readonly branch: string };

export const worktreeRemoteHead = async ({
  worktreePath,
  branch,
}: RemoteHeadParams): Promise<string | null> => {
  return invokeCommand<string | null>('worktree_remote_head', { worktreePath, branch });
};

export const worktreeDiffCommit = async (worktreePath: string, sha: string): Promise<string> => {
  return invokeCommand<string>('worktree_diff_commit', { worktreePath, sha });
};

export type DiffRangeParams = {
  readonly worktreePath: string;
  readonly base: string;
  readonly head: string;
};

export const worktreeDiffRange = async ({
  worktreePath,
  base,
  head,
}: DiffRangeParams): Promise<string> => {
  return invokeCommand<string>('worktree_diff_range', { worktreePath, base, head });
};

export type SetAsidePathsParams = {
  readonly worktreePath: string;
  readonly base: string;
  readonly paths: ReadonlyArray<string>;
  readonly message: string;
};

export type SetAsidePaths = {
  readonly patch: string;
  readonly head: string;
  readonly isCommitted: boolean;
};

export const worktreeSetAsidePaths = async ({
  worktreePath,
  base,
  paths,
  message,
}: SetAsidePathsParams): Promise<SetAsidePaths> => {
  return invokeCommand<SetAsidePaths>('worktree_set_aside_paths', {
    args: { worktreePath, base, paths, message },
  });
};

export type ScratchAddParams = {
  readonly worktreePath: string;
  readonly sha: string;
  readonly slug: string;
};

export const worktreeScratchAdd = async ({
  worktreePath,
  sha,
  slug,
}: ScratchAddParams): Promise<string> => {
  return invokeCommand<string>('worktree_scratch_add', { worktreePath, sha, slug });
};

export type ScratchRemoveParams = {
  readonly worktreePath: string;
  readonly scratchPath: string;
};

export const worktreeScratchRemove = async ({
  worktreePath,
  scratchPath,
}: ScratchRemoveParams): Promise<void> => {
  return invokeCommand<void>('worktree_scratch_remove', { worktreePath, scratchPath });
};

export const worktreeDiffWorking = async (
  worktreePath: string,
  scope: WorktreeDiffScope,
): Promise<string> => {
  return invokeCommand<string>('worktree_diff_working', { worktreePath, scope });
};

type SyncBranchRefParams = {
  readonly worktreePath: string;
  readonly branch: string;
  readonly expectedSha: string;
  readonly workspaceId: WorkspaceId;
  readonly projectId: string;
};

export type BranchRefSync =
  | { readonly kind: 'updated' }
  | { readonly kind: 'unchanged' }
  | { readonly kind: 'failed'; readonly message: string };

export const worktreeSyncBranchRef = async ({
  worktreePath,
  branch,
  expectedSha,
  workspaceId,
  projectId,
}: SyncBranchRefParams): Promise<BranchRefSync> =>
  invokeCommand<BranchRefSync>('worktree_sync_branch_ref', {
    worktreePath,
    branch,
    expectedSha,
    workspaceId,
    projectId,
  });

type OriginBranchParams = {
  readonly worktreePath: string;
  readonly branch: string;
};

export type OriginFetch = {
  readonly fetched: boolean;
  readonly error: string | null;
  readonly remoteHead: string | null;
};

type FetchOriginBranchParams = OriginBranchParams & {
  readonly workspaceId?: WorkspaceId;
  readonly projectId?: string;
};

export const worktreeFetchOriginBranch = async ({
  worktreePath,
  branch,
  workspaceId,
  projectId,
}: FetchOriginBranchParams): Promise<OriginFetch> =>
  invokeCommand<OriginFetch>('worktree_fetch_origin_branch', {
    worktreePath,
    branch,
    workspaceId,
    projectId,
  });

export type FixOnOrigin = {
  readonly onOrigin: boolean;
  readonly landedAs: string | null;
};

export const worktreeFixOnOrigin = async ({
  worktreePath,
  branch,
  sha,
}: OriginBranchParams & { readonly sha: string }): Promise<FixOnOrigin> =>
  invokeCommand<FixOnOrigin>('worktree_fix_on_origin', { worktreePath, branch, sha });

export type FixLocation = {
  readonly isKnown: boolean;
  readonly landedAs: string | null;
  readonly pathExists: boolean | null;
};

export const worktreeLocateFix = async ({
  worktreePath,
  sha,
  path = null,
}: {
  readonly worktreePath: string;
  readonly sha: string;
  readonly path?: string | null;
}): Promise<FixLocation> =>
  invokeCommand<FixLocation>('worktree_locate_fix', { worktreePath, sha, path });

export type OriginCommit = {
  readonly sha: string;
  readonly author: string;
  readonly email: string;
  readonly subject: string;
  readonly committedAt: number;
};

type OriginCommitsTouchingParams = OriginBranchParams & {
  readonly path: string;
  readonly startLine: number;
  readonly endLine: number;
  readonly sinceSecs: number;
};

export const worktreeOriginCommitsTouching = async ({
  worktreePath,
  branch,
  path,
  startLine,
  endLine,
  sinceSecs,
}: OriginCommitsTouchingParams): Promise<ReadonlyArray<OriginCommit>> =>
  invokeCommand<ReadonlyArray<OriginCommit>>('worktree_origin_commits_touching', {
    worktreePath,
    branch,
    path,
    startLine,
    endLine,
    sinceSecs,
  });

export const worktreeStatus = async ({
  worktreePath,
  baseBranch,
}: WorktreeBaseParams): Promise<WorktreeStatus> => {
  return invokeCommand<WorktreeStatus>('worktree_status', {
    worktreePath,
    baseBranch: baseBranch ?? null,
  });
};

export type LocalBranchInfo = {
  readonly name: string;
  readonly inUse: boolean;
  readonly hasUncommitted: boolean;
};

const localBranchesCache = new Map<string, ReadonlyArray<LocalBranchInfo>>();

export const getCachedLocalBranches = (
  repoPath: string,
): ReadonlyArray<LocalBranchInfo> | undefined => localBranchesCache.get(repoPath);

export const invalidateLocalBranchesCache = (repoPath: string): void => {
  localBranchesCache.delete(repoPath);
};

export const listLocalBranches = async (
  repoPath: string,
): Promise<ReadonlyArray<LocalBranchInfo>> => {
  const branches = await invokeCommand<ReadonlyArray<LocalBranchInfo>>(
    'worktree_list_local_branches',
    {
      repoPath,
    },
  );
  localBranchesCache.set(repoPath, branches);
  return branches;
};

type ListBranchNamesParams = {
  readonly repoPath: string;
};

export const listBranchNames = async ({
  repoPath,
}: ListBranchNamesParams): Promise<ReadonlyArray<string>> => {
  return invokeCommand<ReadonlyArray<string>>('worktree_list_branch_names', { repoPath });
};

type RepoDefaultBaseBranchParams = {
  readonly repoPath: string;
};

export const repoDefaultBaseBranch = async ({
  repoPath,
}: RepoDefaultBaseBranchParams): Promise<string | null> => {
  return invokeCommand<string | null>('worktree_repo_default_base_branch', { repoPath });
};

export type BranchMergeState =
  | { readonly kind: 'unknown' }
  | { readonly kind: 'protected' }
  | { readonly kind: 'merged-via-merge' }
  | { readonly kind: 'merged-via-rebase' }
  | { readonly kind: 'merged-via-pr' }
  | { readonly kind: 'merged-then'; readonly newCommits: number }
  | { readonly kind: 'no-own-commits' }
  | { readonly kind: 'not-merged'; readonly ahead: number };

type BranchMergeStateParams = {
  readonly repoPath: string;
  readonly branch: string;
  readonly base?: string | null;
  readonly mergedHead?: string | null;
};

export const branchMergeState = async ({
  repoPath,
  branch,
  base = null,
  mergedHead = null,
}: BranchMergeStateParams): Promise<BranchMergeState> => {
  return invokeCommand<BranchMergeState>('worktree_branch_merge_state', {
    repoPath,
    branch,
    base,
    mergedHead,
  });
};
export type ChangeBranchArgs = {
  readonly repoPath: string;
  readonly worktreePath: string;
  readonly branch: string;
  readonly createNew: boolean;
};

export type ChangedBranch = {
  readonly adopted: boolean;
};

export const changeWorktreeBranch = async (args: ChangeBranchArgs): Promise<ChangedBranch> => {
  return invokeCommand<ChangedBranch>('worktree_change_branch', { args });
};

type BranchHolderParams = {
  readonly repoPath: string;
  readonly branch: string;
};

export const worktreeBranchHolder = async ({
  repoPath,
  branch,
}: BranchHolderParams): Promise<string | null> => {
  return invokeCommand<string | null>('worktree_branch_holder', { repoPath, branch });
};

export type RemoteBranchInfo = {
  readonly name: string;
  readonly author: string;
  readonly sha: string;
  readonly timestamp: number;
  readonly hasLocal: boolean;
};

export const listRemoteBranches = async (
  repoPath: string,
): Promise<ReadonlyArray<RemoteBranchInfo>> => {
  return invokeCommand<ReadonlyArray<RemoteBranchInfo>>('worktree_list_remote_branches', {
    repoPath,
  });
};

export const fetchRemoteBranches = async (repoPath: string): Promise<void> => {
  await invokeCommand('worktree_fetch_remote_branches', { repoPath });
};

export type RemoteBranchState = {
  readonly remoteAhead: number;
  readonly localOwn: number;
  readonly remoteContainsLocal: boolean;
  readonly remoteSha: string;
  readonly localSha: string;
};

type RemoteBranchStateParams = {
  readonly repoPath: string;
  readonly branch: string;
  readonly base?: string | null;
};

export const remoteBranchState = async ({
  repoPath,
  branch,
  base = null,
}: RemoteBranchStateParams): Promise<RemoteBranchState | null> => {
  return invokeCommand<RemoteBranchState | null>('worktree_remote_branch_state', {
    repoPath,
    branch,
    base,
  });
};

type MoveToRemoteCommitsParams = {
  readonly worktreePath: string;
  readonly branch: string;
};

export const moveToRemoteCommits = async ({
  worktreePath,
  branch,
}: MoveToRemoteCommitsParams): Promise<void> => {
  await invokeCommand('worktree_use_remote_commits', { worktreePath, branch });
};

export type FileSides = {
  readonly old: string | null;
  readonly new: string | null;
  readonly isTooLarge: boolean;
};

type WorktreeFileSidesParams = WorktreeBaseParams & {
  readonly path: string;
  readonly oldRev?: string | null;
  readonly newRev?: string | null;
};

type RawFileSides = Pick<FileSides, 'old' | 'new'> & Readonly<Record<'too_large', boolean>>;

export const worktreeFileSides = async ({
  worktreePath,
  path,
  oldRev,
  newRev,
  baseBranch,
}: WorktreeFileSidesParams): Promise<FileSides> => {
  const sides = await invokeCommand<RawFileSides>('worktree_file_sides', {
    worktreePath,
    path,
    oldRev: oldRev ?? null,
    newRev: newRev ?? null,
    baseBranch: baseBranch ?? null,
  });
  return { old: sides.old, new: sides.new, isTooLarge: sides.too_large };
};

export type GrepMatch = {
  readonly path: string;
  readonly line: number;
  readonly column: number;
  readonly text: string;
};

export type GrepResult = {
  readonly matches: ReadonlyArray<GrepMatch>;
  readonly isTruncated: boolean;
};

type RawGrepResult = Pick<GrepResult, 'matches'> & Readonly<Record<'truncated', boolean>>;

type WorktreeGrepWordParams = { readonly worktreePath: string; readonly word: string };

export const worktreeGrepWord = async ({
  worktreePath,
  word,
}: WorktreeGrepWordParams): Promise<GrepResult> => {
  const result = await invokeCommand<RawGrepResult>('worktree_grep_word', { worktreePath, word });
  return { matches: result.matches, isTruncated: result.truncated };
};
