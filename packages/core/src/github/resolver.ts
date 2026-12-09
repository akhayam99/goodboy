import type {
  LinkedIssue,
  PullRequestChecks,
  PullRequestState,
  PullRequestStateKind,
} from '@goodboy/types';
import { ownValue } from '../ownValue';
import { classifyGhFailure } from './classifyGhFailure';
import type { GhJsonShape, GhRunner, GhRunOptions } from './gh';
import { GhCliError, runJson } from './gh';
import { isPullRequestGone } from './isPullRequestGone';
import { fetchMergeQueuePlacements, type MergeQueuePlacement } from './merge-queue';

export const PR_FIELDS = [
  'number',
  'title',
  'url',
  'state',
  'isDraft',
  'mergeable',
  'baseRefName',
  'headRefName',
  'reviewDecision',
  'statusCheckRollup',
  'updatedAt',
  'body',
  'autoMergeRequest',
  'headRefOid',
  'mergedAt',
  'author',
  'reviewRequests',
] as const;

const PR_FIELDS_WITHOUT_ROLLUP = PR_FIELDS.filter((field) => field !== 'statusCheckRollup');

type RawStatusCheck = {
  state?: string | null;
  status?: string | null;
  conclusion?: string | null;
};

export type RawPullRequest = {
  number: number;
  title: string;
  url: string;
  state: 'OPEN' | 'CLOSED' | 'MERGED';
  isDraft: boolean;
  mergeable: 'MERGEABLE' | 'CONFLICTING' | 'UNKNOWN' | null;
  baseRefName: string;
  headRefName: string;
  reviewDecision: 'APPROVED' | 'CHANGES_REQUESTED' | 'REVIEW_REQUIRED' | null;
  statusCheckRollup?: ReadonlyArray<RawStatusCheck> | null;
  updatedAt: string;
  body: string | null;
  autoMergeRequest: Record<string, unknown> | null;
  headRefOid?: string | null;
  mergedAt?: string | null;
  author?: { readonly login?: string | null; readonly avatarUrl?: string | null } | null;
  reviewRequests?: ReadonlyArray<unknown> | null;
};

type ClosingIssueRef = {
  number: number;
  title?: string;
  url: string;
};

const UNFINISHED_CHECK_STATUSES = new Set([
  'REQUESTED',
  'QUEUED',
  'IN_PROGRESS',
  'WAITING',
  'PENDING',
]);

const FAILED_CHECK_CONCLUSIONS = new Set([
  'FAILURE',
  'CANCELLED',
  'TIMED_OUT',
  'ACTION_REQUIRED',
  'STARTUP_FAILURE',
]);

const FAILED_CHECK_STATES = new Set(['FAILURE', 'ERROR']);

const PASSED_CHECK_CONCLUSIONS = new Set(['SUCCESS', 'NEUTRAL', 'SKIPPED', 'STALE']);

type CheckOutcome = 'pending' | 'success' | 'failure';

const readCheckSignal = ({ value }: { value?: string | null }): string | null => {
  const normalized = (value ?? '').trim().toUpperCase();
  return normalized === '' ? null : normalized;
};

const classifyCheck = ({ check }: { check: RawStatusCheck }): CheckOutcome => {
  const status = readCheckSignal({ value: check.status });
  if (status != null && UNFINISHED_CHECK_STATUSES.has(status)) {
    return 'pending';
  }
  const conclusion = readCheckSignal({ value: check.conclusion });
  if (conclusion != null && FAILED_CHECK_CONCLUSIONS.has(conclusion)) {
    return 'failure';
  }
  const state = readCheckSignal({ value: check.state });
  if (state != null && FAILED_CHECK_STATES.has(state)) {
    return 'failure';
  }
  if (conclusion != null && PASSED_CHECK_CONCLUSIONS.has(conclusion)) {
    return 'success';
  }
  if (state === 'SUCCESS') {
    return 'success';
  }
  return 'pending';
};

const deriveChecks = ({ raw }: { raw: RawPullRequest }): PullRequestChecks => {
  const checks = raw.statusCheckRollup ?? [];
  if (checks.length === 0) {
    return null;
  }
  const outcomes = checks.map((check) => classifyCheck({ check }));
  if (outcomes.includes('failure')) {
    return 'failure';
  }
  if (outcomes.includes('pending')) {
    return 'pending';
  }
  return 'success';
};

const deriveStateKind = ({
  raw,
  mergeQueue,
}: {
  raw: RawPullRequest;
  mergeQueue: MergeQueuePlacement | null;
}): PullRequestStateKind => {
  if (raw.state === 'MERGED') {
    return 'merged';
  }
  if (raw.state === 'CLOSED') {
    return 'closed';
  }
  if (raw.isDraft) {
    return 'draft';
  }
  if (mergeQueue != null) {
    return 'queued';
  }
  if (raw.autoMergeRequest != null) {
    return 'queued';
  }
  if (raw.reviewDecision === 'APPROVED') {
    return 'approved';
  }
  return 'open';
};

const deriveMergeable = ({ raw }: { raw: RawPullRequest }): boolean | null => {
  if (raw.mergeable === 'MERGEABLE') {
    return true;
  }
  if (raw.mergeable === 'CONFLICTING') {
    return false;
  }
  return null;
};

const REVIEW_DECISIONS: Record<string, PullRequestState['reviewDecision']> = {
  APPROVED: 'approved',
  CHANGES_REQUESTED: 'changes_requested',
  REVIEW_REQUIRED: 'review_required',
};

export const toPullRequestState = ({
  raw,
  mergeQueue = null,
  checksUnknown = false,
}: {
  raw: RawPullRequest;
  mergeQueue?: MergeQueuePlacement | null;
  checksUnknown?: boolean;
}): PullRequestState => ({
  number: raw.number,
  title: raw.title,
  url: raw.url,
  state: deriveStateKind({ raw, mergeQueue }),
  mergeable: deriveMergeable({ raw }),
  checks: checksUnknown ? null : deriveChecks({ raw }),
  ...(checksUnknown && { checksUnknown: true }),
  baseBranch: raw.baseRefName,
  headBranch: raw.headRefName,
  isDraft: raw.isDraft,
  isAutoMerge: raw.autoMergeRequest != null,
  reviewDecision:
    raw.reviewDecision != null
      ? (ownValue({ table: REVIEW_DECISIONS, key: raw.reviewDecision }) ?? null)
      : null,
  body: raw.body ?? '',
  updatedAt: raw.updatedAt,
  mergeQueue,
  headSha: raw.headRefOid ?? null,
  mergedAt: raw.mergedAt ?? null,
  author:
    raw.author?.login == null
      ? null
      : { login: raw.author.login, avatarUrl: raw.author.avatarUrl ?? null },
  ...(raw.reviewRequests != null && { hasReviewRequests: raw.reviewRequests.length > 0 }),
});

type PrJsonRead<T> = {
  readonly value: T;
  readonly checksUnknown: boolean;
};

type ReadPrJsonParams = {
  readonly runner: GhRunner;
  readonly argsFor: (params: { readonly fields: ReadonlyArray<string> }) => ReadonlyArray<string>;
  readonly opts: GhRunOptions;
  readonly shape: GhJsonShape;
};

const readPrJson = async <T>({
  runner,
  argsFor,
  opts,
  shape,
}: ReadPrJsonParams): Promise<PrJsonRead<T>> => {
  try {
    const value = await runJson<T>({ runner, args: argsFor({ fields: PR_FIELDS }), opts, shape });
    return { value, checksUnknown: false };
  } catch (err) {
    if (!(err instanceof GhCliError) || classifyGhFailure({ stderr: err.stderr }) !== 'denied') {
      throw err;
    }
    const value = await runJson<T>({
      runner,
      args: argsFor({ fields: PR_FIELDS_WITHOUT_ROLLUP }),
      opts,
      shape,
    });
    return { value, checksUnknown: true };
  }
};

export const resolvePrForBranch = async (
  runner: GhRunner,
  repo: string,
  branch: string,
  opts: GhRunOptions = {},
): Promise<PullRequestState | null> => {
  const argsFor = ({ fields }: { readonly fields: ReadonlyArray<string> }) => [
    'pr',
    'list',
    '--repo',
    repo,
    '--head',
    branch,
    '--state',
    'all',
    '--limit',
    '5',
    '--json',
    fields.join(','),
  ];
  let read: PrJsonRead<ReadonlyArray<RawPullRequest>>;
  try {
    read = await readPrJson<ReadonlyArray<RawPullRequest>>({
      runner,
      argsFor,
      opts,
      shape: 'array',
    });
  } catch (err) {
    if (err instanceof GhCliError) {
      return null;
    }
    throw err;
  }
  const raw = read.value;
  if (raw.length === 0) {
    return null;
  }
  const open = raw.filter((p) => p.state === 'OPEN');
  open.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const head = open[0] ?? [...raw].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  if (head == null) {
    return null;
  }
  const placements = await fetchMergeQueuePlacements({ runner, repo, branch, opts });
  return toPullRequestState({
    raw: head,
    mergeQueue: placements.get(head.number) ?? null,
    checksUnknown: read.checksUnknown,
  });
};

type ViewPullRequestParams = {
  readonly runner: GhRunner;
  readonly repo: string;
  readonly number: number;
  readonly opts?: GhRunOptions;
};

export const viewPullRequest = async ({
  runner,
  repo,
  number,
  opts = {},
}: ViewPullRequestParams): Promise<PullRequestState | null> => {
  const argsFor = ({ fields }: { readonly fields: ReadonlyArray<string> }) => [
    'pr',
    'view',
    String(number),
    '--repo',
    repo,
    '--json',
    fields.join(','),
  ];
  try {
    const read = await readPrJson<RawPullRequest>({ runner, argsFor, opts, shape: 'object' });
    return toPullRequestState({ raw: read.value, checksUnknown: read.checksUnknown });
  } catch (err) {
    if (err instanceof GhCliError) {
      return null;
    }
    throw err;
  }
};

export type PullRequestLookup =
  { readonly kind: 'found'; readonly pr: PullRequestState } | { readonly kind: 'gone' };

type LookupFieldsParams = {
  readonly fields: ReadonlyArray<string>;
};

export const lookupPullRequest = async ({
  runner,
  repo,
  number,
  opts = {},
}: ViewPullRequestParams): Promise<PullRequestLookup> => {
  const argsFor = ({ fields }: LookupFieldsParams) => [
    'pr',
    'view',
    String(number),
    '--repo',
    repo,
    '--json',
    fields.join(','),
  ];
  try {
    const read = await readPrJson<RawPullRequest>({ runner, argsFor, opts, shape: 'object' });
    return {
      kind: 'found',
      pr: toPullRequestState({ raw: read.value, checksUnknown: read.checksUnknown }),
    };
  } catch (err) {
    if (err instanceof GhCliError && isPullRequestGone({ stderr: err.stderr })) {
      return { kind: 'gone' };
    }
    throw err;
  }
};

export const listPrsForBranch = async (
  runner: GhRunner,
  repo: string,
  branch: string,
  opts: GhRunOptions = {},
): Promise<ReadonlyArray<PullRequestState>> => {
  const argsFor = ({ fields }: { readonly fields: ReadonlyArray<string> }) => [
    'pr',
    'list',
    '--repo',
    repo,
    '--head',
    branch,
    '--state',
    'all',
    '--limit',
    '20',
    '--json',
    fields.join(','),
  ];
  const read = await readPrJson<ReadonlyArray<RawPullRequest>>({
    runner,
    argsFor,
    opts,
    shape: 'array',
  });
  const raw = read.value;
  if (raw.length === 0) {
    return [];
  }
  const placements = await fetchMergeQueuePlacements({ runner, repo, branch, opts });
  return [...raw]
    .sort((a, b) => {
      const aTerminal = a.state === 'OPEN' ? 0 : 1;
      const bTerminal = b.state === 'OPEN' ? 0 : 1;
      if (aTerminal !== bTerminal) {
        return aTerminal - bTerminal;
      }
      return b.updatedAt.localeCompare(a.updatedAt);
    })
    .map((pr) =>
      toPullRequestState({
        raw: pr,
        mergeQueue: placements.get(pr.number) ?? null,
        checksUnknown: read.checksUnknown,
      }),
    );
};

const LINKED_KEYWORD_RE =
  /\b(close[sd]?|fix(?:es|ed)?|resolve[sd]?|ref(?:s|erence[sd]?)?)\s+#(\d+)/gi;

export const parseLinkedIssuesFromBody = (
  body: string,
  repoUrl: string,
): ReadonlyArray<LinkedIssue> => {
  const seen = new Map<number, LinkedIssue>();
  const repoBase = (repoUrl.split('/pull/', 1)[0] ?? repoUrl).replace(/\.git$/, '');
  for (const match of body.matchAll(LINKED_KEYWORD_RE)) {
    const keyword = match[1]?.toLowerCase();
    const numberStr = match[2];
    if (!keyword || !numberStr) {
      continue;
    }
    const number = Number.parseInt(numberStr, 10);
    if (!Number.isFinite(number)) {
      continue;
    }
    const closes = !keyword.startsWith('ref');
    const existing = seen.get(number);
    if (!existing || (closes && !existing.closes)) {
      seen.set(number, {
        number,
        url: `${repoBase}/issues/${number}`,
        closes,
      });
    }
  }
  return [...seen.values()].sort((a, b) => a.number - b.number);
};

export const fetchLinkedIssues = async (
  runner: GhRunner,
  repo: string,
  pr: PullRequestState,
  opts: GhRunOptions = {},
): Promise<ReadonlyArray<LinkedIssue>> => {
  const fromBody = parseLinkedIssuesFromBody(pr.body, pr.url);
  try {
    const args = [
      'pr',
      'view',
      String(pr.number),
      '--repo',
      repo,
      '--json',
      'closingIssuesReferences',
    ];
    const res = await runJson<{ closingIssuesReferences: ReadonlyArray<ClosingIssueRef> }>({
      runner,
      args,
      opts,
      shape: 'object',
    });
    const merged = new Map<number, LinkedIssue>();
    for (const item of fromBody) merged.set(item.number, item);
    for (const item of res.closingIssuesReferences ?? []) {
      const existing = merged.get(item.number);
      merged.set(item.number, {
        number: item.number,
        title: item.title,
        url: item.url,
        closes: existing?.closes ?? true,
      });
    }
    return [...merged.values()].sort((a, b) => a.number - b.number);
  } catch (err) {
    if (err instanceof GhCliError) {
      return fromBody;
    }
    throw err;
  }
};

export const detectRepoSlug = async (
  runner: GhRunner,
  cwd: string,
  workspaceId?: string,
  projectId?: string,
): Promise<string | null> => {
  try {
    const res = await runner.run(
      ['repo', 'view', '--json', 'nameWithOwner', '-q', '.nameWithOwner'],
      {
        cwd,
        workspaceId,
        projectId,
      },
    );
    if (res.exitCode !== 0) {
      return null;
    }
    const slug = res.stdout.trim();
    return slug.length > 0 ? slug : null;
  } catch {
    return null;
  }
};
