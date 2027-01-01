import { PULL_REQUEST_NOUNS, REVIEW_SOURCE_LABEL } from '@goodboy/core/review-source';
import { pullRequestKindOf } from '../../../shared/utils/pullRequestKind';
import type {
  PullRequestHost,
  SessionAttentionReason,
  SessionPrFetchState,
  SessionStageInfo,
} from '@goodboy/types';
import { ATTENTION_REASON_META } from '../../../features/session/session-stage';
import {
  couldntFixWords,
  needsYouWords,
  pushFailedWords,
} from '../../../features/resolve/notes/attentionWords';
import {
  attentionFactsOf,
  internReasons,
  isErrorReason,
  isHumanInputReason,
  type AttentionFactsParams,
} from './attentionFactsOf';
import type { SettledOutcome } from './settledOutcomeOf';
import { mergedShareWordsOf } from '../../../features/session/mergedShareWordsOf';

type Params = AttentionFactsParams & {
  readonly settledOutcome?: SettledOutcome | null;
  readonly hasRunningAgent?: boolean;
  readonly isPrReview?: boolean;
  readonly requestLabel?: string;
  readonly prFetchState?: SessionPrFetchState;
  readonly requestHost?: PullRequestHost;
  readonly remainingWork?: number;
  readonly remainingReason?: string | null;
  readonly branchesWithoutRequest?: number;
  readonly requests?: NonNullable<SessionStageInfo['requests']>;
  readonly hasRun?: boolean;
  readonly stoppedRunWord?: string | null;
};

type StageWithoutRequest = Pick<
  SessionStageInfo,
  'stage' | 'reason' | 'shortReason' | 'attention'
> & {
  readonly isRunning?: boolean;
  readonly isStageDefault?: true;
};

type ReasonTextParams = {
  readonly label: string;
  readonly openQuestionCount: number;
  readonly fixNeedsYouCount: number;
  readonly fixCouldntFixCount: number;
  readonly pushFailedCount: number;
  readonly noteNeedsYouCount: number;
  readonly noteCouldntFixCount: number;
  readonly stoppedRunWord: string | null;
};

const REASON_TEXT: Record<SessionAttentionReason, (params: ReasonTextParams) => string> = {
  'needs-approval': () => ATTENTION_REASON_META['needs-approval'].words,
  'agent-error': () => ATTENTION_REASON_META['agent-error'].words,
  'push-failed': ({ pushFailedCount }) => pushFailedWords({ count: pushFailedCount }),
  'plan-approval': () => ATTENTION_REASON_META['plan-approval'].words,
  'open-question': ({ openQuestionCount }) =>
    openQuestionCount === 1 ? '1 open question' : `${openQuestionCount} open questions`,
  'fix-needs-you': ({ fixNeedsYouCount, noteNeedsYouCount }) =>
    needsYouWords({ comments: fixNeedsYouCount, notes: noteNeedsYouCount }),
  'ci-failed': ({ label }) => `${label}: checks failed`,
  'changes-requested': ({ label }) => `${label}: changes requested`,
  'fix-couldnt-fix': ({ fixCouldntFixCount, noteCouldntFixCount }) =>
    couldntFixWords({ comments: fixCouldntFixCount, notes: noteCouldntFixCount }),
  'pr-queued': ({ label }) => `${label} in the merge queue`,
  'pr-approved': ({ label }) => `${label} is ready to merge`,
  'unread-reply': () => ATTENTION_REASON_META['unread-reply'].words,
  'run-stopped': ({ stoppedRunWord }) =>
    stoppedRunWord ?? ATTENTION_REASON_META['run-stopped'].words,
  'run-paused-at-limit': () => ATTENTION_REASON_META['run-paused-at-limit'].words,
  'run-waits-for-go': () => ATTENTION_REASON_META['run-waits-for-go'].words,
  'auto-needs-you': () => ATTENTION_REASON_META['auto-needs-you'].words,
  'slack-reply-waiting': () => ATTENTION_REASON_META['slack-reply-waiting'].words,
  'browser-ask': () => ATTENTION_REASON_META['browser-ask'].words,
};

const SETTLED_TEXT: Record<SettledOutcome, string> = {
  answered: 'answered',
  finished: 'finished',
  'report-ready': 'report ready',
  'plan-ready': 'plan ready',
};

const NO_REQUESTS: NonNullable<SessionStageInfo['requests']> = [];

type ShareParams = {
  readonly requests: NonNullable<SessionStageInfo['requests']>;
};

type MergedShare = Readonly<{
  merged: number;
  total: number;
}>;

const mergedShareOf = ({ requests }: ShareParams): MergedShare => {
  const merged = requests.filter((request) => request.state === 'merged').length;
  const live = requests.filter(
    (request) => request.state !== 'merged' && request.state !== 'closed',
  ).length;
  return { merged, total: merged + live };
};

type ShareWordsParams = {
  readonly share: MergedShare;
  readonly host: PullRequestHost;
};

const shareWordsOf = ({ share, host }: ShareWordsParams): string | null =>
  share.merged > 0 && share.merged < share.total
    ? mergedShareWordsOf({ merged: share.merged, total: share.total, host })
    : null;

const settledWordsOf = ({ requests }: ShareParams): string | null => {
  if (requests.length < 2) {
    return null;
  }
  const merged = requests.filter((request) => request.state === 'merged').length;
  const closed = requests.length - merged;
  if (closed === 0) {
    return `${merged} merged`;
  }
  return merged === 0 ? `${closed} closed` : `${merged} merged, ${closed} closed`;
};

type MissingParams = {
  readonly count: number;
  readonly host: PullRequestHost;
};

const missingWordsOf = ({ count, host }: MissingParams): string | null => {
  if (count === 0) {
    return null;
  }
  const noun = PULL_REQUEST_NOUNS[host].short;
  return count === 1 ? `1 branch has no ${noun}` : `${count} branches have no ${noun}`;
};

const deriveStage = (params: Params): StageWithoutRequest => {
  const {
    pr,
    openQuestionCount,
    fixNeedsYouCount = 0,
    fixCouldntFixCount = 0,
    pushFailedCount = 0,
    noteNeedsYouCount = 0,
    noteCouldntFixCount = 0,
    hasRunningAgent = false,
    isPrReview = false,
    requestLabel,
    prFetchState = 'known',
    requestHost = 'github',
    remainingWork = 0,
    remainingReason = null,
    branchesWithoutRequest = 0,
    requests = NO_REQUESTS,
    hasRun = true,
    stoppedRunWord = null,
    isBranchless = false,
    settledOutcome = null,
  } = params;
  const label = requestLabel ?? (pr === null ? '' : `PR #${pr.number}`);
  const share = mergedShareOf({ requests });
  const tally = shareWordsOf({ share, host: requestHost });
  const facts = attentionFactsOf(params);
  const [winner] = facts;
  const isLive = hasRunningAgent;
  const reasonText = (reason: SessionAttentionReason): string =>
    REASON_TEXT[reason]({
      label,
      openQuestionCount,
      fixNeedsYouCount,
      fixCouldntFixCount,
      pushFailedCount,
      noteNeedsYouCount,
      noteCouldntFixCount,
      stoppedRunWord,
    });
  const blocker = facts.find(
    (reason) => isErrorReason({ reason }) || isHumanInputReason({ reason }),
  );
  if (blocker !== undefined && (blocker === winner || isLive)) {
    return {
      stage: 'attention',
      reason: reasonText(blocker),
      attention: blocker,
      isRunning: !isErrorReason({ reason: blocker }) && isLive,
    };
  }
  if (hasRunningAgent && tally !== null) {
    return { stage: 'running', reason: tally, attention: null, isRunning: true };
  }
  if (hasRunningAgent) {
    return {
      stage: 'running',
      reason: 'agent running',
      attention: null,
      isRunning: true,
      isStageDefault: true,
    };
  }
  if (winner === 'pr-queued') {
    return { stage: 'review', reason: reasonText(winner), attention: winner };
  }
  if (winner !== undefined) {
    return { stage: 'attention', reason: reasonText(winner), attention: winner };
  }
  if (isBranchless && settledOutcome !== null) {
    return { stage: 'done', reason: SETTLED_TEXT[settledOutcome], attention: null };
  }
  if (isBranchless) {
    return {
      stage: 'building',
      reason: hasRun ? 'ready for work' : 'not started',
      attention: null,
    };
  }
  if (isPrReview && pr === null) {
    return { stage: 'review', reason: 'reviewing an external PR', attention: null };
  }
  if (pr === null && prFetchState === 'unknown') {
    return {
      stage: 'building',
      reason: `checking ${REVIEW_SOURCE_LABEL[requestHost]}`,
      shortReason: '',
      attention: null,
    };
  }
  if (pr === null && prFetchState === 'refused') {
    return {
      stage: 'building',
      reason: `couldn't read ${REVIEW_SOURCE_LABEL[requestHost]}`,
      attention: null,
    };
  }
  if (pr === null && prFetchState === 'unreachable') {
    return {
      stage: 'building',
      reason: `${REVIEW_SOURCE_LABEL[requestHost]} unreachable`,
      shortReason: `couldn't reach ${REVIEW_SOURCE_LABEL[requestHost]}, will retry`,
      attention: null,
    };
  }
  if (pr === null && settledOutcome !== null) {
    return { stage: 'done', reason: SETTLED_TEXT[settledOutcome], attention: null };
  }
  if (pr === null) {
    return hasRun
      ? {
          stage: 'building',
          reason: `no ${PULL_REQUEST_NOUNS[requestHost].short} yet`,
          attention: null,
          isStageDefault: true,
        }
      : { stage: 'building', reason: 'not started', attention: null };
  }
  const missing = missingWordsOf({ count: branchesWithoutRequest, host: requestHost });
  if (pr.state === 'merged' || pr.state === 'closed') {
    const settled = settledWordsOf({ requests }) ?? `${label} ${pr.state}`;
    if (missing !== null) {
      return { stage: 'building', reason: `${settled}, ${missing}`, attention: null };
    }
    if (remainingWork > 0) {
      return {
        stage: 'review',
        reason: `${settled}, ${remainingReason ?? `${remainingWork} still open`}`,
        attention: null,
      };
    }
    return { stage: 'done', reason: settled, attention: null };
  }
  if (tally !== null && missing !== null) {
    return { stage: 'building', reason: `${tally}, ${missing}`, attention: null };
  }
  if (tally !== null) {
    return { stage: 'review', reason: tally, attention: null };
  }
  if (pr.isDraft) {
    return { stage: 'review', reason: `draft ${label}`, shortReason: '', attention: null };
  }
  if (pr.checks === 'pending') {
    return {
      stage: 'review',
      reason: `${label}: checks run`,
      shortReason: '',
      attention: null,
    };
  }
  return {
    stage: 'review',
    reason: `${label} awaiting review`,
    attention: null,
    isStageDefault: true,
  };
};

export const deriveSessionStage = (params: Params): SessionStageInfo => {
  const { isStageDefault = false, isRunning = false, ...stage } = deriveStage(params);
  const share = mergedShareOf({ requests: params.requests ?? NO_REQUESTS });
  return {
    ...stage,
    addsFact: !isStageDefault,
    prState:
      params.pr == null
        ? null
        : pullRequestKindOf({ state: params.pr.state, isDraft: params.pr.isDraft }),
    isRunning,
    otherReasons: internReasons({
      reasons: attentionFactsOf(params).filter((reason) => reason !== stage.attention),
    }),
    openQuestionCount: params.openQuestionCount,
    fixNeedsYouCount: params.fixNeedsYouCount ?? 0,
    fixCouldntFixCount: params.fixCouldntFixCount ?? 0,
    pushFailedCount: params.pushFailedCount ?? 0,
    noteNeedsYouCount: params.noteNeedsYouCount ?? 0,
    noteCouldntFixCount: params.noteCouldntFixCount ?? 0,
    requests: params.requests ?? NO_REQUESTS,
    mergedRequests: share.merged,
    countedRequests: share.total,
    shareWords: shareWordsOf({ share, host: params.requestHost ?? 'github' }),
  };
};
