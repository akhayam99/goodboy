import type {
  MountId,
  MountPullRequestProvider,
  PullRequestState,
  SessionId,
  WorktreeStatus,
} from '@goodboy/types';
import { CONFIRM_REFUSED_REASON } from '../../../../features/auto/CONFIRM_REFUSED_REASON';
import { currentAskAnswerPort } from '../../../../features/auto/askAnswerPort';
import { AUTO_STARTING_SENTENCE } from '../../../../features/auto/autoStartingSentence';
import { readWorktreeStatusNow } from '../../../runtime/worktreeStatuses/cache';
import { branchPushFactsOf } from '../../../../shared/lib/branchPushState';
import { sessionPullRequestOf } from '../../review-source/sessionPullRequestOf';
import { scribeKeyOf } from '../../scribe/scribeKeyOf';
import { getSessionRepo } from '../../worktrees/getSessionRepo';
import { PrPushFailedError } from '../PrPushFailedError';
import type { GetFn } from '../types';
import { branchRequestTextOf, type BranchRequestText } from './branchRequestTextOf';

export type SeenBranch = {
  readonly branch: string;
  readonly headSha: string;
};

export type OpenBranchRequestParams = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly provider: MountPullRequestProvider;
  readonly seen: SeenBranch;
  readonly text?: { readonly title: string; readonly body: string };
  readonly isDraft?: boolean;
};

export type OpenBranchRequestOutcome =
  | { readonly kind: 'opened'; readonly number: number | null; readonly url: string | null }
  | { readonly kind: 'already-open'; readonly number: number; readonly url: string }
  | { readonly kind: 'needs-form'; readonly reason: 'no-text' | 'online-differs' }
  | { readonly kind: 'running' };

const BRANCH_CHANGED = 'The branch changed since you were asked. Nothing went online. Try again.';
const NO_BRANCH = 'No branch is linked to this folder yet. Nothing went online.';
const NOT_READ = "The branch can't be read now. Nothing went online. Try again.";
const NOT_OPENED = 'The branch is online, but the pull request did not open.';

const running = new Set<MountId>();

type TargetParams = Pick<OpenBranchRequestParams, 'sessionId' | 'mountId'> & {
  readonly get: GetFn;
};

const liveRequestOf = ({ get, sessionId, mountId }: TargetParams): PullRequestState | null => {
  const pr = sessionPullRequestOf({ state: get(), sessionId, mountId });
  return pr !== null && pr.state !== 'merged' && pr.state !== 'closed' ? pr : null;
};

type SeenParams = TargetParams & Pick<OpenBranchRequestParams, 'seen'>;

const readSameBranch = async ({
  get,
  sessionId,
  mountId,
  seen,
}: SeenParams): Promise<WorktreeStatus> => {
  const repo = getSessionRepo({ get, sessionId, mountId });
  if (repo == null || repo.branch === '') {
    throw new Error(NO_BRANCH);
  }
  const status = await readWorktreeStatusNow({ worktreePath: repo.worktreePath, baseBranch: null });
  if (status === null) {
    throw new Error(NOT_READ);
  }
  if (
    repo.branch !== seen.branch ||
    status.branch !== seen.branch ||
    status.head !== seen.headSha ||
    status.inProgress !== null
  ) {
    throw new Error(BRANCH_CHANGED);
  }
  return status;
};

type PushParams = SeenParams & {
  readonly canPushWhileAgentWorks?: true;
};

const pushSeen = async ({
  get,
  sessionId,
  mountId,
  seen,
  canPushWhileAgentWorks,
}: PushParams): Promise<void> => {
  const pushed = await get().pushBranch({
    sessionId,
    mountId,
    mode: 'plain',
    sha: seen.headSha,
    expectedBranch: seen.branch,
    ...(canPushWhileAgentWorks === true && { canPushWhileAgentWorks }),
  });
  if (!pushed.ok && pushed.reason === 'busy') {
    throw new Error(pushed.error);
  }
  if (!pushed.ok) {
    throw new PrPushFailedError({ branch: seen.branch, mountId, output: pushed.error });
  }
};

type OpenParams = SeenParams & {
  readonly text: BranchRequestText;
  readonly isDraft: boolean;
};

type AnswerParams = OpenParams & {
  readonly askId: string;
};

const openThroughTheAsk = async ({
  askId,
  ...params
}: AnswerParams): Promise<OpenBranchRequestOutcome> => {
  const { get, sessionId, mountId } = params;
  const port = currentAskAnswerPort();
  if (port === null) {
    throw new Error(AUTO_STARTING_SENTENCE);
  }
  await pushSeen({ ...params, canPushWhileAgentWorks: true });
  const answered = await port({ askId, answer: 'allow' });
  if (answered === 'refused') {
    throw new Error(CONFIRM_REFUSED_REASON);
  }
  await get().loadAutoTrees({ sessionId });
  const live = liveRequestOf({ get, sessionId, mountId });
  if (live !== null) {
    return { kind: 'opened', number: live.number, url: live.url };
  }
  const work = get().scribeWork[scribeKeyOf({ mountId, kind: 'pr' })];
  throw new Error(work?.error ?? NOT_OPENED);
};

const openOnGithub = async ({
  get,
  sessionId,
  mountId,
  seen,
  text,
  isDraft,
}: OpenParams): Promise<OpenBranchRequestOutcome> => {
  const created = await get().createPrForSession({
    sessionId,
    mountId,
    title: text.title,
    body: text.body,
    draft: isDraft,
    isScribeBody: text.source !== 'given',
    pushSha: seen.headSha,
    ...(text.base === null ? {} : { base: text.base }),
  });
  return { kind: 'opened', ...created };
};

const openOnGitlab = async ({
  get,
  sessionId,
  mountId,
  seen,
  text,
  isDraft,
}: OpenParams): Promise<OpenBranchRequestOutcome> => {
  await pushSeen({ get, sessionId, mountId, seen });
  const created = await get().createMrForSession({
    sessionId,
    mountId,
    title: text.title,
    description: text.body,
    draft: isDraft,
    ...(text.base === null ? {} : { targetBranch: text.base }),
  });
  return { kind: 'opened', ...created };
};

type SeenOpenParams = OpenBranchRequestParams & {
  readonly get: GetFn;
};

const givenTextOf = ({ text }: Pick<OpenBranchRequestParams, 'text'>): BranchRequestText | null =>
  text === undefined || text.title.trim() === ''
    ? null
    : {
        source: 'given',
        askId: null,
        title: text.title,
        body: text.body,
        isDraft: false,
        base: null,
      };

const openSeenBranch = async ({
  get,
  sessionId,
  mountId,
  provider,
  seen,
  text: given,
  isDraft,
}: SeenOpenParams): Promise<OpenBranchRequestOutcome> => {
  const live = liveRequestOf({ get, sessionId, mountId });
  if (live !== null) {
    return { kind: 'already-open', number: live.number, url: live.url };
  }
  const text =
    givenTextOf({ text: given }) ?? branchRequestTextOf({ state: get(), sessionId, mountId });
  if (text === null || provider === 'bitbucket') {
    return { kind: 'needs-form', reason: 'no-text' };
  }
  const status = await readSameBranch({ get, sessionId, mountId, seen });
  const online = branchPushFactsOf({ status }).state.kind;
  if (online === 'diverged' || online === 'behind') {
    return { kind: 'needs-form', reason: 'online-differs' };
  }
  const open = { get, sessionId, mountId, seen, text, isDraft: isDraft ?? text.isDraft };
  if (text.askId !== null && !open.isDraft) {
    return openThroughTheAsk({ ...open, askId: text.askId });
  }
  return provider === 'gitlab' ? openOnGitlab(open) : openOnGithub(open);
};

type SliceParams = {
  readonly get: GetFn;
};

export const openBranchRequest =
  ({ get }: SliceParams) =>
  async ({ mountId, ...rest }: OpenBranchRequestParams): Promise<OpenBranchRequestOutcome> => {
    if (running.has(mountId)) {
      return { kind: 'running' };
    }
    running.add(mountId);
    try {
      return await openSeenBranch({ get, mountId, ...rest });
    } finally {
      running.delete(mountId);
    }
  };
