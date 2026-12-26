import type { PullRequestHost, PullRequestState } from '@goodboy/types';
import type { Tone } from '@goodboy/ui';
import { REVIEW_SOURCE_LABEL } from '@goodboy/core/review-source';
import type { FactRead } from '../../shared/lib/factRead';
import { countNoun } from '../../shared/utils/countNoun';
import { namedListOf } from '../../shared/utils/namedListOf';
import { onlineAheadLineOf } from './onlineAheadLineOf';
import { ordinalOf } from '../../shared/utils/ordinalOf';
import { NAMES } from '../../shared/utils/names';
import type { PullRequestPresentationState } from '../../shared/utils/pullRequestPresentation';
import type { BranchStep, BranchStepKind } from './branchStepOf';

export type RequestVerdictKind =
  | 'unread'
  | 'merged'
  | 'closed'
  | 'queued'
  | 'armed'
  | 'pushing'
  | 'question'
  | 'working'
  | 'fixes'
  | 'draft'
  | 'toFix'
  | 'toCommit'
  | 'toPush'
  | 'onlineAhead'
  | 'stopped'
  | 'conflicts'
  | 'checking'
  | 'checksUnread'
  | 'commentsUnread'
  | 'askAgain'
  | 'notAsked'
  | 'waiting'
  | 'theirs'
  | 'blocked'
  | 'ready';

export type RequestVerdict = {
  readonly kind: RequestVerdictKind;
  readonly tone: Tone;
  readonly long: string;
  readonly spoken: string;
  readonly short: string;
};

export type RequestVerdictFacts = {
  readonly state: PullRequestPresentationState;
  readonly step: BranchStep;
  readonly host: PullRequestHost;
  readonly base: string;
  readonly author: string | null;
  readonly isOwn: boolean;
  readonly isReachable: boolean;
  readonly readAt: string | null;
  readonly settledAge: string | null;
  readonly commentsRead: FactRead;
  readonly comments: number;
  readonly isHeldByThreads: boolean;
  readonly waitingFixes: number;
  readonly checks: 'none' | 'pending' | 'failing' | 'green' | 'unknown';
  readonly failingChecks: number;
  readonly checksDone: number | null;
  readonly checksTotal: number | null;
  readonly isAwaitingRun: boolean;
  readonly review: PullRequestState['reviewDecision'];
  readonly changesBy: ReadonlyArray<string>;
  readonly waitsFor: ReadonlyArray<string>;
  readonly isPushing: boolean;
  readonly onlineCommits: ReadonlyArray<{ readonly author?: string }>;
  readonly unpushed: number;
  readonly uncommitted: number;
  readonly replies: number;
  readonly hasConflicts: boolean;
  readonly conflictFiles: number;
  readonly isStopOpen: boolean;
  readonly isAutoMerge: boolean;
  readonly queuePosition: number | null;
  readonly isMergeKnown: boolean;
  readonly work: string | null;
  readonly blockedReason: string | null;
};

export const NO_VERDICT_FACTS: RequestVerdictFacts = {
  state: 'open',
  step: null,
  host: 'github',
  base: 'main',
  author: null,
  isOwn: true,
  isReachable: true,
  readAt: null,
  settledAge: null,
  commentsRead: 'read',
  comments: 0,
  isHeldByThreads: false,
  waitingFixes: 0,
  checks: 'none',
  failingChecks: 0,
  checksDone: null,
  checksTotal: null,
  isAwaitingRun: false,
  review: null,
  changesBy: [],
  waitsFor: [],
  isPushing: false,
  onlineCommits: [],
  unpushed: 0,
  uncommitted: 0,
  replies: 0,
  hasConflicts: false,
  conflictFiles: 0,
  isStopOpen: false,
  isAutoMerge: false,
  queuePosition: null,
  isMergeKnown: true,
  work: null,
  blockedReason: null,
};

type FactsParams = {
  readonly facts: RequestVerdictFacts;
};

type StepKindParams = FactsParams & {
  readonly step: BranchStepKind | 'working';
};

const askKindOf = ({ facts }: FactsParams): RequestVerdictKind => {
  if (facts.isHeldByThreads) {
    return 'toFix';
  }
  return facts.review === 'changes_requested' ? 'askAgain' : 'notAsked';
};

const stepKindOf = ({ step, facts }: StepKindParams): RequestVerdictKind => {
  switch (step) {
    case 'answer':
      return 'question';
    case 'working':
      return 'working';
    case 'apply':
    case 'startCheckFix':
      return 'fixes';
    case 'fixComments':
    case 'suggestRun':
    case 'fixChecks':
      return facts.state === 'draft' ? 'draft' : 'toFix';
    case 'commit':
      return 'toCommit';
    case 'push':
      return facts.isPushing ? 'pushing' : 'toPush';
    case 'retryPush':
    case 'pushCheckFix':
    case 'publish':
      return 'toPush';
    case 'bringIn':
      return 'onlineAhead';
    case 'resolve':
      return 'conflicts';
    case 'openRequest':
      return openKindOf({ facts });
    case 'markReady':
      return 'draft';
    case 'requestReview':
      return facts.isAutoMerge ? 'armed' : askKindOf({ facts });
    case 'review':
      return openKindOf({ facts });
    case 'merge':
      return 'ready';
    case 'reopen':
      return 'closed';
    case 'removeWorktree':
    case 'archiveSession':
      return 'merged';
    default: {
      const unexpected: never = step;
      return unexpected;
    }
  }
};

const failingCountOf = ({ facts }: FactsParams): number =>
  facts.checks === 'failing' ? Math.max(facts.failingChecks, 1) : 0;

const isWaiting = ({ facts }: FactsParams): boolean =>
  facts.checks === 'pending' || facts.isAwaitingRun || facts.review === 'review_required';

const openKindOf = ({ facts }: FactsParams): RequestVerdictKind => {
  if (facts.isStopOpen) {
    return 'stopped';
  }
  if (facts.hasConflicts) {
    return 'conflicts';
  }
  if (facts.comments > 0 || (facts.checks === 'failing' && !facts.isAwaitingRun)) {
    return 'toFix';
  }
  if (facts.unpushed > 0) {
    return 'toPush';
  }
  if (facts.isHeldByThreads) {
    return 'toFix';
  }
  if (facts.commentsRead !== 'read') {
    return facts.commentsRead === 'failed' ? 'commentsUnread' : 'checking';
  }
  if (facts.checks === 'unknown') {
    return 'checksUnread';
  }
  if (facts.isAutoMerge) {
    return 'armed';
  }
  if (facts.review === 'changes_requested') {
    return facts.waitsFor.length > 0 ? 'waiting' : 'askAgain';
  }
  if (isWaiting({ facts })) {
    return 'waiting';
  }
  if (!facts.isMergeKnown) {
    return 'checking';
  }
  return facts.isOwn ? 'blocked' : 'theirs';
};

const verdictKindOf = ({ facts }: FactsParams): RequestVerdictKind => {
  if (facts.state === 'merged') {
    return 'merged';
  }
  if (facts.state === 'closed') {
    return 'closed';
  }
  if (!facts.isReachable) {
    return 'unread';
  }
  if (facts.step !== null) {
    return facts.state === 'queued' ? 'queued' : stepKindOf({ step: facts.step, facts });
  }
  if (facts.state === 'queued') {
    return facts.isAutoMerge && facts.queuePosition === null ? 'armed' : 'queued';
  }
  return facts.state === 'draft' ? 'draft' : openKindOf({ facts });
};

const commentsWordOf = ({ facts }: FactsParams): string =>
  countNoun({ count: facts.comments, one: 'comment' });

const failedWordOf = ({ facts }: FactsParams): string =>
  facts.failingChecks === 0
    ? 'Checks failed'
    : `${countNoun({ count: facts.failingChecks, one: 'check' })} failed`;

const OPEN_ON_GITLAB = 'comments open on GitLab';

const isHeldElsewhere = ({ facts }: FactsParams): boolean =>
  facts.isHeldByThreads && facts.comments === 0;

const thingsToFixOf = ({ facts }: FactsParams): ReadonlyArray<string> => {
  const things = [
    ...(facts.comments > 0 ? [commentsWordOf({ facts })] : []),
    ...(failingCountOf({ facts }) > 0
      ? [countNoun({ count: failingCountOf({ facts }), one: 'check' })]
      : []),
    ...(facts.hasConflicts ? ['conflicts'] : []),
    ...(isHeldElsewhere({ facts }) ? [OPEN_ON_GITLAB] : []),
  ];
  return things.length === 0 ? ['a reviewer asked for changes'] : things;
};

const checksProgressOf = ({ facts }: FactsParams): string =>
  facts.checksDone === null || facts.checksTotal === null || facts.checksTotal === 0
    ? ''
    : `, ${facts.checksDone} of ${facts.checksTotal} done`;

const reviewWaitOf = ({ facts }: FactsParams): string | null => {
  if (facts.waitsFor.length > 0) {
    return namedListOf({ items: facts.waitsFor });
  }
  return facts.review === 'review_required' ? 'a review' : null;
};

const isWaitingOnChecks = ({ facts }: FactsParams): boolean =>
  facts.checks === 'pending' || facts.isAwaitingRun;

const waitingLongOf = ({ facts }: FactsParams): string => {
  const review = reviewWaitOf({ facts });
  if (!isWaitingOnChecks({ facts })) {
    return `Waiting for ${review ?? 'a review'}`;
  }
  return review === null
    ? `Waiting for checks${checksProgressOf({ facts })}`
    : `Waiting for checks and ${review}`;
};

const waitingShortOf = ({ facts }: FactsParams): string =>
  isWaitingOnChecks({ facts })
    ? 'Checks run'
    : `Waits for ${reviewWaitOf({ facts }) ?? 'a review'}`;

const askedForChangesOf = ({ facts }: FactsParams): string =>
  facts.changesBy.length === 0 ? 'A reviewer' : namedListOf({ items: facts.changesBy });

const draftLongOf = ({ facts }: FactsParams): string => {
  const failing = failingCountOf({ facts });
  const things = [
    ...(facts.comments > 0 ? [commentsWordOf({ facts })] : []),
    ...(failing > 0 ? [countNoun({ count: failing, one: 'failed check' })] : []),
  ];
  return things.length === 0
    ? "Draft. Reviewers aren't told yet"
    : `Draft, with ${namedListOf({ items: things })}`;
};

const commitsWordOf = ({ facts }: FactsParams): string =>
  countNoun({ count: Math.max(facts.unpushed, 1), one: 'commit' });

const toPushLongOf = ({ facts }: FactsParams): string => {
  if (facts.step === 'retryPush') {
    return "The last push didn't go through";
  }
  if (facts.step === 'pushCheckFix') {
    return 'The fix for the check waits to go online';
  }
  if (facts.step === 'publish') {
    const replies = Math.max(facts.replies, 1);
    return `${countNoun({ count: replies, one: 'reply', many: 'replies' })} ${replies === 1 ? 'waits' : 'wait'} to go online`;
  }
  const waits = `${commitsWordOf({ facts })} ${facts.unpushed > 1 ? 'wait' : 'waits'} to go online`;
  return facts.state === 'draft' ? `Draft. ${waits}` : waits;
};

const notCommittedOf = ({ facts }: FactsParams): string =>
  `${countNoun({ count: Math.max(facts.uncommitted, 1), one: 'file' })} not committed`;

const toCommitLongOf = ({ facts }: FactsParams): string =>
  facts.unpushed > 0
    ? `${notCommittedOf({ facts })} · ${commitsWordOf({ facts })} ${facts.unpushed > 1 ? 'wait' : 'waits'} to go online`
    : notCommittedOf({ facts });

const fixesLongOf = ({ facts }: FactsParams): string => {
  if (facts.step === 'startCheckFix') {
    return 'A fix for the failed check waits for you';
  }
  const count = Math.max(facts.waitingFixes, 1);
  return `${countNoun({ count, one: 'fix', many: 'fixes' })} ${count === 1 ? 'waits' : 'wait'} for you`;
};

const toFixShortOf = ({ facts }: FactsParams): string => {
  if (failingCountOf({ facts }) > 0) {
    return failedWordOf({ facts });
  }
  if (facts.comments > 0) {
    return `${commentsWordOf({ facts })} to fix`;
  }
  return facts.isHeldByThreads ? 'Comments open on GitLab' : 'Changes requested';
};

const withAgeOf = ({ facts, word, link }: AgeParams): string =>
  facts.settledAge === null || facts.settledAge === '' ? word : `${word}${link}${facts.settledAge}`;

type AgeParams = FactsParams & {
  readonly word: string;
  readonly link: string;
};

const conflictsLongOf = ({ facts }: FactsParams): string =>
  facts.conflictFiles > 0
    ? `Conflicts with ${facts.base} in ${countNoun({ count: facts.conflictFiles, one: 'file' })}`
    : `Conflicts with ${facts.base}`;

const checkingLongOf = ({ facts }: FactsParams): string =>
  facts.commentsRead === 'reading'
    ? 'Reading the comments'
    : `${REVIEW_SOURCE_LABEL[facts.host]} still checks if it can merge`;

type Words = Omit<RequestVerdict, 'kind' | 'spoken'>;

const withoutTicksOf = ({ facts }: FactsParams): RequestVerdictFacts => ({
  ...facts,
  checksDone: null,
  readAt: null,
  settledAge: null,
});

const VERDICT_WORDS: Readonly<Record<RequestVerdictKind, (params: FactsParams) => Words>> = {
  unread: ({ facts }) => ({
    tone: 'neutral',
    long: `${REVIEW_SOURCE_LABEL[facts.host]} can't be reached${facts.readAt === null ? '' : `. This is from ${facts.readAt}`}`,
    short: 'Not read',
  }),
  merged: ({ facts }) => ({
    tone: 'merged',
    long: withAgeOf({ facts, word: `Merged into ${facts.base}`, link: ' ' }),
    short: 'Merged',
  }),
  closed: ({ facts }) => ({
    tone: 'danger',
    long: withAgeOf({ facts, word: 'Closed without merging', link: ', ' }),
    short: 'Closed',
  }),
  queued: ({ facts }) => ({
    tone: 'warning',
    long:
      facts.queuePosition === null
        ? NAMES.inMergeQueue
        : `${NAMES.inMergeQueue}, ${ordinalOf({ n: facts.queuePosition })}`,
    short: NAMES.inMergeQueue,
  }),
  armed: ({ facts }) => ({
    tone: 'info',
    long: `Merges by itself when the checks pass${checksProgressOf({ facts })}`,
    short: 'Merges when checks pass',
  }),
  pushing: ({ facts }) => ({
    tone: 'info',
    long: `Pushing ${commitsWordOf({ facts })}`,
    short: 'Pushing',
  }),
  question: () => ({ tone: 'warning', long: 'An agent asks you something', short: 'Asks you' }),
  working: ({ facts }) => ({
    tone: 'info',
    long: facts.work ?? 'An agent works on this branch',
    short: 'Running',
  }),
  fixes: ({ facts }) => ({
    tone: 'warning',
    long: fixesLongOf({ facts }),
    short: `${countNoun({ count: Math.max(facts.waitingFixes, 1), one: 'fix', many: 'fixes' })} ready`,
  }),
  draft: ({ facts }) => ({
    tone: 'draft',
    long: draftLongOf({ facts }),
    short:
      failingCountOf({ facts }) > 0 ? `Draft, ${failedWordOf({ facts }).toLowerCase()}` : 'Draft',
  }),
  toFix: ({ facts }) => ({
    tone: failingCountOf({ facts }) > 0 ? 'danger' : 'warning',
    long: `Can't merge yet: ${namedListOf({ items: thingsToFixOf({ facts }) })}`,
    short: toFixShortOf({ facts }),
  }),
  toCommit: ({ facts }) => ({
    tone: 'warning',
    long: toCommitLongOf({ facts }),
    short: notCommittedOf({ facts }),
  }),
  toPush: ({ facts }) => ({
    tone: facts.step === 'retryPush' ? 'danger' : 'warning',
    long: toPushLongOf({ facts }),
    short: facts.step === 'retryPush' ? 'Push failed' : 'Not pushed',
  }),
  onlineAhead: ({ facts }) => ({
    tone: 'warning',
    long: onlineAheadLineOf({ commits: facts.onlineCommits }),
    short: 'New commits online',
  }),
  stopped: () => ({
    tone: 'warning',
    long: 'The rebase stopped and needs you',
    short: 'Rebase stopped',
  }),
  conflicts: ({ facts }) => ({
    tone: 'warning',
    long: conflictsLongOf({ facts }),
    short: 'Conflicts',
  }),
  checking: ({ facts }) => ({
    tone: 'neutral',
    long: checkingLongOf({ facts }),
    short: 'Checking',
  }),
  checksUnread: () => ({
    tone: 'warning',
    long: "Can't read the checks",
    short: 'Checks unknown',
  }),
  commentsUnread: () => ({
    tone: 'warning',
    long: "Can't read the comments",
    short: 'Comments unknown',
  }),
  askAgain: ({ facts }) => ({
    tone: 'warning',
    long: `${askedForChangesOf({ facts })} asked for changes, and they are in`,
    short: 'Ask again',
  }),
  notAsked: ({ facts }) => ({
    tone: facts.review === 'review_required' ? 'warning' : 'neutral',
    long: 'Nobody has been asked to review it',
    short: 'No review yet',
  }),
  waiting: ({ facts }) => ({
    tone: isWaitingOnChecks({ facts }) ? 'info' : 'success',
    long: waitingLongOf({ facts }),
    short: waitingShortOf({ facts }),
  }),
  theirs: ({ facts }) => ({
    tone: 'success',
    long: `Ready for ${facts.author ?? 'its author'} to merge`,
    short: 'Ready to merge',
  }),
  blocked: ({ facts }) => ({
    tone: 'neutral',
    long: facts.blockedReason ?? "Can't merge yet",
    short: 'Not ready',
  }),
  ready: () => ({ tone: 'success', long: 'Ready to merge', short: 'Ready to merge' }),
};

export const requestVerdictOf = ({ facts }: FactsParams): RequestVerdict => {
  const kind = verdictKindOf({ facts });
  const words = VERDICT_WORDS[kind];
  return { kind, ...words({ facts }), spoken: words({ facts: withoutTicksOf({ facts }) }).long };
};
