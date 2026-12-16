import type { SpineState } from '@goodboy/ui/run-spine';
import { NAMES } from '../../../../shared/utils/names';
import type { RowPhase, RowState } from '../../../workTreeModel/rowState';
import { statePresentationOf } from '../../../workTreeModel/statePresentation';

type Params = {
  readonly row: RowState;
  readonly isCompleted: boolean;
};

export type SpineRunState = Readonly<{
  state: SpineState;
  word: string;
}>;

type WaitingParams = {
  readonly row: RowState;
};

const WORD_OF_PHASE: Record<RowPhase, string> = {
  queued: NAMES.queued,
  running: NAMES.running,
  waiting: NAMES.needsYou,
  failed: NAMES.failed,
  done: NAMES.done,
  closed: NAMES.stopped,
  skipped: NAMES.skipped,
};

const waitingStateOf = ({ row }: WaitingParams): SpineState => {
  const reason = row.reason;
  if (reason === null) {
    return 'needsYou';
  }
  switch (reason.kind) {
    case 'needsApproval':
      return 'needsApproval';
    case 'blocked':
    case 'noArtifact':
      return 'blocked';
    case 'stopped':
    case 'agentStopped':
    case 'job':
      return 'stopped';
    case 'auto':
      return reason.word === NAMES.paused ? 'paused' : 'needsYou';
    case 'question':
    case 'openQuestions':
    case 'failed':
    case 'closed':
    case 'saved':
    case 'skipped':
    case 'notFinished':
    case 'didNotStart':
    case 'awaitingFirstMessage':
    case 'review':
      return 'needsYou';
    default: {
      const exhaustive: never = reason;
      return exhaustive;
    }
  }
};

const stateOfPhase = ({ row, isCompleted }: Params): SpineState => {
  switch (row.phase) {
    case 'queued':
      return 'queued';
    case 'running':
      return 'running';
    case 'failed':
      return 'failed';
    case 'done':
      return 'done';
    case 'skipped':
      return 'skipped';
    case 'closed':
      return isCompleted ? 'done' : 'stopped';
    case 'waiting':
      return waitingStateOf({ row });
    default: {
      const exhaustive: never = row.phase;
      return exhaustive;
    }
  }
};

export const spineStateOfRow = ({ row, isCompleted }: Params): SpineRunState => ({
  state: stateOfPhase({ row, isCompleted }),
  word: statePresentationOf({ state: row })?.word ?? WORD_OF_PHASE[row.phase],
});
