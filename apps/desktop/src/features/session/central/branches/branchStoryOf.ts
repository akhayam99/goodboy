import { countNoun } from '../../../../shared/utils/countNoun';
import { NAMES } from '../../../../shared/utils/names';
import { pullRequestKindOf } from '../../../../shared/utils/pullRequestKind';
import type { StageTrackState, Tone } from '@goodboy/ui';
import { requestGlanceOf } from '../../../branch/requestGlanceOf';
import type { RequestVerdictKind } from '../../../branch/requestVerdictOf';
import type { BranchFacts, BranchRequestFacts } from './branchFactsOf';
import { WORK_STATE_TONE } from '../../../../shared/utils/workStateTone';
import type { BranchState } from './branchStateTone';

type BranchStepId = 'commits' | 'pushed' | 'pr' | 'checks' | 'review' | 'merged';

type BranchStep = Readonly<{
  id: BranchStepId;
  label: string;
  name: string;
  state: StageTrackState;
}>;

type BranchRank = 0 | 1 | 2 | 3 | 4 | 5;

type BranchStory = Readonly<{
  steps: ReadonlyArray<BranchStep>;
  state: BranchState;
  word: string;
  tone: Tone;
  blocker: string;
  rank: BranchRank;
}>;

export type BranchDetailWords = Readonly<{
  failingChecks: ReadonlyArray<string>;
  openThreads: number;
  failingCount?: number;
}>;

type StepSpec = Readonly<{ id: BranchStepId; label: string }>;

const STEPS: ReadonlyArray<StepSpec> = [
  { id: 'commits', label: 'Commit' },
  { id: 'pushed', label: 'Push' },
  { id: 'pr', label: 'Pull request' },
  { id: 'checks', label: 'Checks' },
  { id: 'review', label: 'Review' },
  { id: 'merged', label: 'Merge' },
];

type Standing = Readonly<{
  at: number;
  branchState: BranchState;
  word: string;
  blocker: string;
}>;

const BLOCKED: BranchRank = 0;
const READY: BranchRank = 1;
const YOUR_MOVE: BranchRank = 2;
const AGENT_WORKS: BranchRank = 3;
const WAITING_ON_OTHERS: BranchRank = 4;
const OVER: BranchRank = 5;

const RANK_OF_STATE: Readonly<Record<BranchState, BranchRank>> = {
  'checks-failing': BLOCKED,
  conflicts: BLOCKED,
  'changes-requested': BLOCKED,
  gone: BLOCKED,
  approved: READY,
  ready: READY,
  'not-pushed': YOUR_MOVE,
  'no-request': YOUR_MOVE,
  draft: YOUR_MOVE,
  'nothing-committed': YOUR_MOVE,
  'in-review': WAITING_ON_OTHERS,
  'checks-running': WAITING_ON_OTHERS,
  queued: WAITING_ON_OTHERS,
  open: WAITING_ON_OTHERS,
  rebasing: WAITING_ON_OTHERS,
  unread: WAITING_ON_OTHERS,
  merged: OVER,
  closed: OVER,
};

type FactParams = {
  readonly fact: BranchFacts;
};

type DetailParams = FactParams & {
  readonly detail: BranchDetailWords | null;
};

const skipsOf = ({ fact }: FactParams): ReadonlyArray<BranchStepId> => {
  const request = fact.request;
  if (request === null || fact.isStale || request.state === 'closed') {
    return [];
  }
  const skips: Array<BranchStepId> = [];
  if (request.checks === null && request.isChecksAbsent) {
    skips.push('checks');
  }
  if (request.reviewDecision === null && request.isReviewOptional) {
    skips.push('review');
  }
  return skips;
};

const behindPhraseOf = ({ fact }: FactParams): string | null =>
  fact.behind !== null && fact.behind > 0 ? `${fact.behind} behind ${fact.baseBranch}` : null;

type OnlyDetailParams = {
  readonly detail: BranchDetailWords | null;
};

const failingBlockerOf = ({ detail }: OnlyDetailParams): string => {
  if (detail === null || detail.failingChecks.length === 0) {
    return 'Failed on the last push';
  }
  return `${detail.failingChecks.join(', ')} failed`;
};

const changesBlockerOf = ({ detail }: OnlyDetailParams): string => {
  if (detail === null || detail.openThreads === 0) {
    return 'A reviewer asked for changes';
  }
  return `${countNoun({ count: detail.openThreads, one: 'thread', many: 'threads' })} to answer`;
};

type ReadyParams = {
  readonly request: BranchRequestFacts;
  readonly isChecksSkipped: boolean;
  readonly isReviewSkipped: boolean;
};

const readyBlockerOf = ({ request, isChecksSkipped, isReviewSkipped }: ReadyParams): string => {
  if (isChecksSkipped && isReviewSkipped) {
    return 'No checks or review required';
  }
  if (request.reviewDecision === 'approved') {
    return isChecksSkipped ? 'No checks on this repo' : 'Ready to merge';
  }
  return isReviewSkipped ? 'No review required' : 'Every check passed';
};

type VerdictStateParams = {
  readonly request: BranchRequestFacts;
  readonly kind: RequestVerdictKind;
};

const requestBranchStateOf = ({ request, kind }: VerdictStateParams): BranchState => {
  switch (kind) {
    case 'merged':
    case 'closed':
    case 'queued':
    case 'conflicts':
      return kind;
    case 'toFix':
    case 'draft':
      if (request.checks === 'failure') {
        return 'checks-failing';
      }
      return kind === 'draft' ? 'draft' : 'changes-requested';
    case 'toCommit':
    case 'toPush':
    case 'onlineAhead':
    case 'pushing':
      return 'not-pushed';
    case 'askAgain':
      return 'changes-requested';
    case 'waiting':
      return request.checks === 'pending' ? 'checks-running' : 'in-review';
    case 'armed':
      return 'checks-running';
    case 'ready':
    case 'theirs':
      return request.reviewDecision === 'approved' ? 'approved' : 'ready';
    case 'stopped':
      return 'rebasing';
    case 'unread':
    case 'question':
    case 'working':
    case 'fixes':
    case 'checking':
    case 'checksUnread':
    case 'commentsUnread':
    case 'notAsked':
    case 'blocked':
      return 'open';
    default: {
      const unexpected: never = kind;
      return unexpected;
    }
  }
};

const STEP_OF_STATE: Readonly<Record<BranchState, number>> = {
  unread: 0,
  rebasing: 0,
  'nothing-committed': 0,
  gone: 1,
  'not-pushed': 1,
  'no-request': 2,
  draft: 2,
  open: 2,
  closed: 2,
  'checks-failing': 3,
  'checks-running': 3,
  'changes-requested': 4,
  'in-review': 4,
  conflicts: 4,
  approved: 5,
  ready: 5,
  queued: 5,
  merged: 5,
};

const unpushedOf = ({ fact }: FactParams): number => {
  const push = fact.status?.push;
  return push?.kind === 'ahead' || push?.kind === 'diverged' ? push.ahead : 0;
};

type BlockerParams = DetailParams & {
  readonly request: BranchRequestFacts;
  readonly branchState: BranchState;
};

const draftBlockerOf = ({ request }: Pick<BlockerParams, 'request'>): string => {
  if (request.checks === 'pending') {
    return 'Checks run, then mark it ready';
  }
  return request.checks === 'success' ? 'Checks passed' : 'Not ready for review';
};

const requestBlockerOf = ({ fact, detail, request, branchState }: BlockerParams): string => {
  const skips = skipsOf({ fact });
  const isChecksSkipped = skips.includes('checks');
  const isReviewSkipped = skips.includes('review');
  switch (branchState) {
    case 'queued':
      return `Merging into ${fact.baseBranch}`;
    case 'checks-failing':
      return failingBlockerOf({ detail });
    case 'checks-running':
      return 'Review comes next';
    case 'changes-requested':
      return changesBlockerOf({ detail });
    case 'draft':
      return draftBlockerOf({ request });
    case 'in-review':
      return 'Waiting for a reviewer';
    case 'conflicts':
      return behindPhraseOf({ fact }) ?? 'Needs a rebase';
    case 'not-pushed':
      return `${countNoun({ count: unpushedOf({ fact }), one: 'commit' })} to push`;
    case 'approved':
    case 'ready':
      return readyBlockerOf({ request, isChecksSkipped, isReviewSkipped });
    case 'open':
      return isChecksSkipped ? 'No checks on this repo' : 'No check results yet';
    case 'unread':
    case 'rebasing':
    case 'gone':
    case 'nothing-committed':
    case 'no-request':
    case 'merged':
    case 'closed':
      return '';
    default: {
      const unexpected: never = branchState;
      return unexpected;
    }
  }
};

const requestStandingOf = ({ fact, detail }: DetailParams): Standing => {
  const request = fact.request;
  if (request === null) {
    return { at: 0, branchState: 'unread', word: NAMES.noPullRequest, blocker: '' };
  }
  if (request.state === 'merged') {
    return {
      at: 5,
      branchState: 'merged',
      word: 'Merged',
      blocker: `Into ${fact.baseBranch}`,
    };
  }
  if (request.state === 'closed') {
    return {
      at: 2,
      branchState: 'closed',
      word: 'Closed',
      blocker: 'Not merged',
    };
  }
  if (fact.isStale) {
    return {
      at: 3,
      branchState: request.isDraft ? 'draft' : 'open',
      word: request.isDraft ? 'Draft' : 'Open',
      blocker: fact.checkedAgo === null ? 'Not checked lately' : `Checked ${fact.checkedAgo}`,
    };
  }
  const verdict = requestGlanceOf({
    facts: {
      state: pullRequestKindOf({ state: request.state, isDraft: request.isDraft }),
      checks: request.checks,
      review: request.reviewDecision,
      isMergeable: request.isMergeable,
      isHeldByThreads: request.isHeldByThreads === true,
      isChecksAbsent: request.isChecksAbsent,
      isReviewOptional: request.isReviewOptional,
      base: fact.baseBranch,
      unpushed: unpushedOf({ fact }),
      failingChecks: detail?.failingCount ?? detail?.failingChecks.length ?? 0,
      openThreads: detail?.openThreads ?? null,
    },
  });
  const branchState = requestBranchStateOf({ request, kind: verdict.kind });
  return {
    at: STEP_OF_STATE[branchState],
    branchState,
    word: verdict.short,
    blocker: requestBlockerOf({ fact, detail, request, branchState }),
  };
};

const localStandingOf = ({ fact }: FactParams): Standing => {
  const status = fact.status;
  if (fact.isUnread === true || fact.isReadFailed === true) {
    return { at: 0, branchState: 'unread', word: '', blocker: '' };
  }
  if (status === null) {
    return { at: 0, branchState: 'unread', word: NAMES.noPullRequest, blocker: '' };
  }
  const { ahead, push } = status;
  if (status.isRebasing) {
    return {
      at: 0,
      branchState: 'rebasing',
      word: 'Rebasing',
      blocker: `Onto ${fact.baseBranch}`,
    };
  }
  if (push.kind === 'gone') {
    return {
      at: 1,
      branchState: 'gone',
      word: 'Branch gone',
      blocker: 'Remote branch deleted',
    };
  }
  if (ahead === null && push.kind === 'unknown') {
    return { at: 0, branchState: 'unread', word: '', blocker: '' };
  }
  if (ahead === 0 && (push.kind === 'not-pushed' || push.kind === 'unknown')) {
    const changed = status.changedFiles ?? 0;
    return {
      at: 0,
      branchState: 'nothing-committed',
      word: 'Nothing committed',
      blocker:
        changed > 0
          ? countNoun({ count: changed, one: 'file changed', many: 'files changed' })
          : 'No commits yet',
    };
  }
  if (push.kind === 'not-pushed') {
    return {
      at: 1,
      branchState: 'not-pushed',
      word: 'Not pushed',
      blocker:
        ahead === null
          ? ''
          : `${countNoun({ count: ahead, one: 'commit', many: 'commits' })} to push`,
    };
  }
  if (push.kind === 'ahead' || push.kind === 'diverged') {
    return {
      at: 1,
      branchState: 'not-pushed',
      word: 'Not pushed',
      blocker: `${countNoun({ count: push.ahead, one: 'commit', many: 'commits' })} to push`,
    };
  }
  return {
    at: 2,
    branchState: 'no-request',
    word: NAMES.noPullRequest,
    blocker:
      ahead === null || push.kind === 'unknown'
        ? ''
        : `${countNoun({ count: ahead, one: 'commit', many: 'commits' })} pushed`,
  };
};

type StoryParams = FactParams & {
  readonly detail: BranchDetailWords | null;
};

type StandingParams = {
  readonly standing: Standing;
};

type StepsParams = StandingParams & {
  readonly skips: ReadonlyArray<BranchStepId>;
};

const stepsOf = ({ standing, skips }: StepsParams): ReadonlyArray<BranchStep> =>
  STEPS.map((spec, index) => {
    if (index === standing.at) {
      return { ...spec, name: spec.label, state: 'current' };
    }
    if (skips.includes(spec.id)) {
      return { ...spec, name: `${spec.label} skipped`, state: 'skipped' };
    }
    return { ...spec, name: spec.label, state: index < standing.at ? 'done' : 'todo' };
  });

type JoinParams = {
  readonly parts: ReadonlyArray<string | null>;
};

const joinedOf = ({ parts }: JoinParams): string =>
  parts.filter((part): part is string => part !== null && part !== '').join(', ');

const branchStoryOf = ({ fact, detail }: StoryParams): BranchStory => {
  const isRead = fact.isUnread !== true && fact.isReadFailed !== true;
  const standing =
    fact.request === null || !isRead
      ? localStandingOf({ fact })
      : requestStandingOf({ fact, detail });
  const isOver = isRead && (fact.request?.state === 'merged' || fact.request?.state === 'closed');
  const isLive = fact.liveCount > 0 && !isOver;
  const liveWords =
    fact.liveCount > 1
      ? `${fact.liveCount} agents are working`
      : `${fact.liveTitle ?? 'An agent'} is working`;
  const staleNote = fact.isStale && fact.checkedAgo !== null ? `checked ${fact.checkedAgo}` : null;
  const blocker = isLive ? joinedOf({ parts: [liveWords, staleNote] }) : standing.blocker;
  const stateRank = RANK_OF_STATE[standing.branchState];
  const rank = isLive && stateRank > AGENT_WORKS ? AGENT_WORKS : stateRank;
  return {
    steps: stepsOf({ standing, skips: isRead ? skipsOf({ fact }) : [] }),
    state: standing.branchState,
    word: standing.word,
    tone: WORK_STATE_TONE[standing.branchState],
    blocker,
    rank,
  };
};

export type BranchEntry = Readonly<{
  fact: BranchFacts;
  story: BranchStory;
}>;

export type BranchEntries = Readonly<{
  live: ReadonlyArray<BranchEntry>;
  finished: ReadonlyArray<BranchEntry>;
}>;

type EntriesParams = {
  readonly facts: ReadonlyArray<BranchFacts>;
  readonly detailByMountId: ReadonlyMap<string, BranchDetailWords>;
};

export const branchEntriesOf = ({ facts, detailByMountId }: EntriesParams): BranchEntries => {
  const entries = facts.map((fact) => ({
    fact,
    story: branchStoryOf({ fact, detail: detailByMountId.get(fact.mountId) ?? null }),
  }));
  const finished = entries.filter((entry) => entry.story.rank === OVER);
  const live = entries
    .map((entry, index) => ({ entry, index }))
    .filter(({ entry }) => entry.story.rank !== OVER)
    .sort(
      (first, second) =>
        first.entry.story.rank - second.entry.story.rank || first.index - second.index,
    )
    .map(({ entry }) => entry);
  return { live, finished };
};
