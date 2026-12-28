import {
  brandId,
  type IsoDateTime,
  type MountId,
  type PrCheckRun,
  type Project,
  type ProjectId,
  type PullRequestState,
  type SessionId,
  type SessionProjectMount,
  type WorktreeStatus,
} from '@goodboy/types';
import type { MountGithubState } from '../../../../../../store/types';

export type CalmBranch = Readonly<{
  id: string;
  project: string;
  branch: string;
  additions: number;
  deletions: number;
  request: Pick<PullRequestState, 'number' | 'state' | 'checks' | 'reviewDecision'> | null;
  files?: number;
  behind?: number;
  uncommitted?: number;
}>;

export const CALM_BRANCHES: ReadonlyArray<CalmBranch> = [
  {
    id: 'credit',
    project: 'payments-api',
    branch: 'hl/fix-duplicate-credit',
    additions: 142,
    deletions: 37,
    request: { number: 318, state: 'open', checks: 'failure', reviewDecision: 'review_required' },
  },
  {
    id: 'retry-state',
    project: 'notify-relay',
    branch: 'hl/surface-retry-state',
    additions: 64,
    deletions: 9,
    request: { number: 57, state: 'open', checks: 'success', reviewDecision: null },
  },
  {
    id: 'backfill',
    project: 'ledger-core',
    branch: 'hl/event-id-backfill',
    additions: 18,
    deletions: 2,
    request: null,
  },
];

export const CALM_MORE_BRANCHES: ReadonlyArray<CalmBranch> = [
  {
    id: 'statement',
    project: 'statement-export',
    branch: 'hl/statement-event-ids',
    additions: 31,
    deletions: 12,
    request: { number: 22, state: 'open', checks: 'pending', reviewDecision: null },
  },
  {
    id: 'console',
    project: 'merchant-console',
    branch: 'hl/show-credit-history',
    additions: 208,
    deletions: 16,
    request: {
      number: 640,
      state: 'open',
      checks: 'success',
      reviewDecision: 'changes_requested',
    },
  },
  ...['guard-log', 'key-index', 'replay-test', 'provider-ids', 'retry-doc'].map(
    (id, index): CalmBranch => ({
      id,
      project: 'payments-api',
      branch: `hl/${id}`,
      additions: 20 + index,
      deletions: index,
      request: {
        number: 300 + index,
        state: 'merged',
        checks: 'success',
        reviewDecision: 'approved',
      },
    }),
  ),
];

export const CALM_LONG_BRANCHES: ReadonlyArray<CalmBranch> = [
  {
    id: 'credit',
    project: 'notify-relay',
    branch: 'hl/split-settlement-reconcile-per-market',
    additions: 12_345,
    deletions: 9_876,
    files: 1_000,
    behind: 128,
    uncommitted: 3,
    request: null,
  },
  {
    id: 'retry-state',
    project: 'notify-relay',
    branch: 'hl/split-settlement-reconcile-per-country-and-currency-of-the-merchant',
    additions: 64,
    deletions: 9,
    behind: 14,
    request: { number: 12_057, state: 'open', checks: 'failure', reviewDecision: null },
  },
  {
    id: 'backfill',
    project: 'northwind-merchant-statement-export-service',
    branch: 'hl/event-id-backfill',
    additions: 18,
    deletions: 2,
    request: null,
  },
];

type ProjectParams = {
  readonly base: Project;
  readonly name: string;
};

export const calmProjectOf = ({ base, name }: ProjectParams): Project => ({
  ...base,
  id: brandId<ProjectId>({ value: `mock-calm-project-${name}` }),
  name,
  rootPath: `~/code/harborline/${name}`,
});

type BranchParams = {
  readonly branch: CalmBranch;
};

export const calmMountIdOf = ({ branch }: BranchParams): MountId =>
  brandId<MountId>({ value: `mock-calm-mount-${branch.id}` });

type MountParams = BranchParams & {
  readonly sessionId: SessionId;
};

export const calmMountOf = ({ branch, sessionId }: MountParams): SessionProjectMount => ({
  mountId: calmMountIdOf({ branch }),
  projectId: brandId<ProjectId>({ value: `mock-calm-project-${branch.project}` }),
  mountName: branch.project,
  worktreePath: `~/code/harborline/${branch.project}-${branch.id}`,
  lastWorktreePath: null,
  repoRoot: `~/code/harborline/${branch.project}`,
  branch: branch.branch,
  baseBranch: 'main',
  parallelIndex: 0,
  diskState: 'present',
  revision: 1,
  sessionId,
  isAttached: true,
});

type GithubParams = BranchParams & {
  readonly now: IsoDateTime;
};

const FAILED_LINT: PrCheckRun = {
  name: 'lint',
  conclusion: 'failure',
  detailsUrl: 'https://example.invalid/harborline/checks/lint',
  durationMs: 41_000,
};

export const calmGithubOf = ({ branch, now }: GithubParams): MountGithubState => {
  const pr: PullRequestState | null =
    branch.request === null
      ? null
      : {
          ...branch.request,
          title: `Work on ${branch.branch}`,
          url: `https://example.invalid/harborline/${branch.project}/pull/${branch.request.number}`,
          mergeable: true,
          baseBranch: 'main',
          headBranch: branch.branch,
          isDraft: false,
          body: '',
          updatedAt: now,
          mergedAt: branch.request.state === 'merged' ? now : null,
        };
  const hasDetail = pr !== null && pr.checks === 'failure';
  return {
    mountId: calmMountIdOf({ branch }),
    projectId: brandId<ProjectId>({ value: `mock-calm-project-${branch.project}` }),
    revision: 1,
    repository: `harborline/${branch.project}`,
    host: 'github.com',
    branch: branch.branch,
    prs: pr === null ? [] : [pr],
    links: [],
    pr,
    linkedIssues: [],
    fetchedAt: now,
    failedAt: null,
    loading: false,
    error: null,
    detail: hasDetail
      ? {
          prNumber: pr.number,
          comments: [],
          reviews: [],
          reviewRequests: [],
          checks: [FAILED_LINT],
        }
      : null,
    detailFetchedAt: hasDetail ? now : null,
    detailLoading: false,
    detailError: null,
  };
};

export const calmStatusOf = ({ branch }: BranchParams): WorktreeStatus => ({
  branch: branch.branch,
  head: '5be02d71c94',
  headSubject: 'Key every credit on the event id',
  upstream: `origin/${branch.branch}`,
  upstreamDistance: { kind: 'known', ahead: 0, behind: 0 },
  mainDistance: {
    kind: 'known',
    ahead: branch.uncommitted === undefined ? 3 : 0,
    behind: branch.behind ?? 0,
  },
  workingTree: {
    kind: 'known',
    staged: 0,
    unstaged: branch.uncommitted ?? 0,
    untracked: 0,
    unmerged: 0,
    changed: branch.uncommitted ?? 0,
  },
  inProgress: null,
});
