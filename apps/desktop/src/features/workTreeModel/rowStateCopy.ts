import type { Tone, WorkNodeState } from '@goodboy/ui';
import { NAMES } from '../../shared/utils/names';
import { formatSpan } from '../../shared/utils/time/formatSpan';
import { REVIEW_COMMENT_NODE, REVIEW_COMMENT_TONE } from '../resolve/reviewCommentState';
import { stoppedPhraseOf } from '../live-state/stoppedPhraseOf';
import type { RowPhase, RowState, RowStateReason } from './rowState';

export type RowNodeState = Exclude<WorkNodeState, 'marker' | 'mixed' | 'finished' | 'merging'>;

export const ROW_NODE_LABEL: Record<RowNodeState, string> = {
  queued: NAMES.queued,
  ready: NAMES.ready,
  running: NAMES.running,
  question: NAMES.needsYou,
  budget: NAMES.paused,
  approval: NAMES.waitingForPermission,
  alert: NAMES.needsYou,
  failed: NAMES.failed,
  approved: 'Approved',
  done: NAMES.done,
  closed: 'Closed by you',
  stopped: 'Stopped by you',
  skipped: 'Skipped',
};

export const NOT_FINISHED = NAMES.notFinished;

type ReasonParams = {
  readonly reason: RowStateReason;
};

type QuietParams = {
  readonly quietMs: number;
};

const QUIET_MINUTE_MS = 60_000;

export const quietSentence = ({ quietMs }: QuietParams): string =>
  `Quiet for ${formatSpan({ from: 0, to: Math.max(QUIET_MINUTE_MS, quietMs) })}`;

const reasonSentence = ({ reason }: ReasonParams): string | null => {
  switch (reason.kind) {
    case 'question':
      return reason.stepLabel == null
        ? 'Needs your answer'
        : `Needs your answer in step ${reason.stepLabel}`;
    case 'openQuestions':
      return null;
    case 'failed':
      return NAMES.failed;
    case 'blocked':
      return 'Tell it what to do next';
    case 'noArtifact':
      return 'No artifact, use Retry capture in the transcript';
    case 'needsApproval':
      return 'Needs permission';
    case 'stopped':
      return 'Stopped by you';
    case 'agentStopped':
      if (reason.isCutStep === true) {
        return NOT_FINISHED;
      }
      return stoppedPhraseOf({ by: reason.by });
    case 'closed':
      return 'Closed by you';
    case 'saved':
      return 'Saved as a note';
    case 'skipped':
      return 'Skipped';
    case 'notFinished':
      return NOT_FINISHED;
    case 'didNotStart':
      return NAMES.notStarted;
    case 'awaitingFirstMessage':
      return 'Write to start';
    case 'job':
    case 'review':
    case 'auto':
      return reason.word;
    default: {
      const exhaustive: never = reason;
      return exhaustive;
    }
  }
};

const reasonShortSentence = ({ reason }: ReasonParams): string | null => {
  switch (reason.kind) {
    case 'question':
      return 'Needs you';
    case 'openQuestions':
      return null;
    case 'agentStopped':
      return reason.isCutStep === true ? NOT_FINISHED : 'Stopped';
    case 'stopped':
      return 'Stopped';
    case 'closed':
      return 'Closed';
    case 'saved':
      return 'Saved as a note';
    case 'awaitingFirstMessage':
      return 'Write to start';
    case 'blocked':
      return NAMES.needsYou;
    case 'noArtifact':
      return 'No artifact';
    case 'needsApproval':
      return 'Needs permission';
    case 'auto':
      return reason.short;
    case 'failed':
    case 'skipped':
    case 'notFinished':
    case 'didNotStart':
    case 'job':
    case 'review':
      return reasonSentence({ reason });
    default: {
      const exhaustive: never = reason;
      return exhaustive;
    }
  }
};

type StateParams = {
  readonly state: RowState;
};

export const rowStateSentence = ({ state }: StateParams): string | null =>
  state.reason == null ? null : reasonSentence({ reason: state.reason });

const PHASE_TONE: Record<RowPhase, Tone> = {
  queued: 'neutral',
  running: 'neutral',
  waiting: 'warning',
  failed: 'danger',
  done: 'neutral',
  closed: 'neutral',
  skipped: 'neutral',
};

export const rowStateShortSentence = ({ state }: StateParams): string | null =>
  state.reason == null ? null : reasonShortSentence({ reason: state.reason });

const NEUTRAL_REASONS: ReadonlySet<RowStateReason['kind']> = new Set([
  'openQuestions',
  'agentStopped',
]);

const isRowStoppedByUser = ({ state }: StateParams): boolean =>
  state.reason?.kind === 'agentStopped';

export const rowStateTone = ({ state }: StateParams): Tone => {
  if (state.reason?.kind === 'review') {
    return REVIEW_COMMENT_TONE[state.reason.state];
  }
  if (state.reason?.kind === 'notFinished') {
    return 'warning';
  }
  return state.reason != null && NEUTRAL_REASONS.has(state.reason.kind)
    ? 'neutral'
    : PHASE_TONE[state.phase];
};

export type RowNode = {
  readonly state: RowNodeState;
  readonly label: string;
};

const nodeStateOf = ({ state }: StateParams): RowNode['state'] => {
  if (state.reason?.kind === 'review') {
    return state.reason.state === 'ready' || state.reason.state === 'edited'
      ? 'ready'
      : REVIEW_COMMENT_NODE[state.reason.state];
  }
  switch (state.phase) {
    case 'queued':
      return 'queued';
    case 'running':
      return 'running';
    case 'waiting':
      if (isRowStoppedByUser({ state })) {
        return 'stopped';
      }
      if (
        state.reason?.kind === 'blocked' ||
        state.reason?.kind === 'noArtifact' ||
        state.reason?.kind === 'needsApproval'
      ) {
        return 'approval';
      }
      return 'question';
    case 'failed':
      return 'failed';
    case 'done':
      return 'done';
    case 'closed':
      return state.reason?.kind === 'stopped' ? 'stopped' : 'closed';
    case 'skipped':
      return 'skipped';
    default: {
      const exhaustive: never = state.phase;
      return exhaustive;
    }
  }
};

export const rowStateNode = ({ state }: StateParams): RowNode => {
  const node = nodeStateOf({ state });
  if (
    state.reason?.kind === 'review' ||
    state.reason?.kind === 'job' ||
    state.reason?.kind === 'auto'
  ) {
    return { state: node, label: state.reason.word };
  }
  if (state.reason?.kind === 'blocked') {
    return { state: node, label: NAMES.needsYou };
  }
  if (state.reason?.kind === 'noArtifact') {
    return { state: node, label: 'No artifact' };
  }
  if (state.reason?.kind === 'needsApproval') {
    return { state: node, label: 'Needs permission' };
  }
  if (state.reason?.kind === 'agentStopped' && state.reason.by === 'app') {
    return { state: node, label: 'Stopped by restart' };
  }
  if (state.reason?.kind === 'agentStopped' && state.reason.isCutStep === true) {
    return { state: node, label: NOT_FINISHED };
  }
  return { state: node, label: ROW_NODE_LABEL[node] };
};
