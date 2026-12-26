export type GhTokenMode = 'absent' | 'gh-cli' | 'pat';

export type GhTokenStatus = {
  mode: GhTokenMode;
  available: boolean;
  version?: string;
  user?: string;
  scopes?: ReadonlyArray<string>;
  scoped?: boolean;
};

export type GithubIssue = {
  number: number;
  title: string;
  body: string;
  url: string;
  state: string;
  labels: ReadonlyArray<string>;
  updatedAt: string;
  author?: string | null;
};

export type GithubIssueComment = {
  id: string;
  author: string;
  authorAvatarUrl: string | null;
  body: string;
  createdAt: string;
  url: string;
};

export type PullRequestStateKind = 'draft' | 'open' | 'approved' | 'queued' | 'merged' | 'closed';

export type RequestStateName = 'open' | 'merged' | 'closed' | 'draft' | 'unknown';

export type PullRequestChecks = 'pending' | 'success' | 'failure' | null;

export type PrMergeMethod = 'squash' | 'merge' | 'rebase';

export type PullRequestAuthor = {
  login: string;
  avatarUrl: string | null;
};

export type PullRequestState = {
  number: number;
  title: string;
  url: string;
  state: PullRequestStateKind;
  mergeable: boolean | null;
  isHeldByThreads?: boolean;
  checks: PullRequestChecks;
  baseBranch: string;
  headBranch: string;
  isDraft: boolean;
  isAutoMerge?: boolean;
  reviewDecision: 'approved' | 'changes_requested' | 'review_required' | null;
  body: string;
  updatedAt: string;
  mergeQueue?: { position: number | null } | null;
  headSha?: string | null;
  mergedAt?: string | null;
  author?: PullRequestAuthor | null;
  checksUnknown?: boolean;
  hasReviewRequests?: boolean;
};

export type GithubInboxPrRole = 'review-requested' | 'author';

export type GithubInboxPullRequest = {
  pr: PullRequestState;
  role: GithubInboxPrRole;
};

export type LinkedIssue = {
  number: number;
  title?: string;
  url: string;
  closes: boolean;
};

export type FileDiffStatus = 'added' | 'modified' | 'deleted' | 'renamed';

export type DiffHunkLine = {
  kind: 'context' | 'add' | 'del';
  oldLine: number | null;
  newLine: number | null;
  text: string;
};

export type DiffHunk = {
  header: string;
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
  lines: ReadonlyArray<DiffHunkLine>;
};

export type FileDiff = {
  path: string;
  oldPath?: string;
  status: FileDiffStatus;
  additions: number;
  deletions: number;
  binary: boolean;
  hunks: ReadonlyArray<DiffHunk>;
};

export type CachedPullRequest = Pick<
  PullRequestState,
  'number' | 'title' | 'url' | 'state' | 'updatedAt'
>;

export type GithubPrCacheEntry = {
  branch: string;
  repoSlug: string;
  pr: CachedPullRequest | null;
  fetchedAt: string;
};

export type PrCheckConclusion =
  | 'success'
  | 'failure'
  | 'neutral'
  | 'cancelled'
  | 'timed_out'
  | 'action_required'
  | 'stale'
  | 'skipped'
  | 'pending'
  | 'unknown';

export type PrCheckRun = {
  name: string;
  conclusion: PrCheckConclusion;
  detailsUrl: string | null;
  durationMs: number | null;
};

export type PrComment = {
  id: string;
  author: string;
  authorAvatarUrl: string | null;
  body: string;
  createdAt: string;
  url: string;
  source: 'issue' | 'review';
  path?: string;
  line?: number;
  resolved?: boolean;
  outdated?: boolean;
  inReplyToId?: string;
  threadId?: string;
  canResolve?: boolean;
};

export type PrReviewState =
  'approved' | 'changes_requested' | 'commented' | 'dismissed' | 'pending';

export type PrReview = {
  id: string;
  author: string;
  authorAvatarUrl: string | null;
  isAuthorBot?: boolean;
  state: PrReviewState;
  submittedAt: string | null;
  body: string;
};

export type PrReviewRequest = {
  login: string;
  avatarUrl: string | null;
  kind: 'user' | 'team';
  isBot?: boolean;
};

export type PrDetailRead = 'ok' | 'denied' | 'failed';

export type PrDetail = {
  prNumber: number;
  comments: ReadonlyArray<PrComment>;
  reviews: ReadonlyArray<PrReview>;
  reviewRequests: ReadonlyArray<PrReviewRequest>;
  checks: ReadonlyArray<PrCheckRun>;
  checksRead?: PrDetailRead;
  checksError?: string | null;
  reviewsRead?: PrDetailRead;
  reviewsError?: string | null;
  reviewRequestsRead?: PrDetailRead;
  reviewRequestsError?: string | null;
};
