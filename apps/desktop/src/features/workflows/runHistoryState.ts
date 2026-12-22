import { NAMES } from '../../shared/utils/names';
import { isAutoBudgetBlock, leadStopOf, type LeadStopState } from '@goodboy/core/auto';
import { runStateOf } from '@goodboy/core/run-state';
import type { WorkflowRunHistoryRow, WorkflowRunLeadFacts } from '@goodboy/db';
import type { DotState } from '@goodboy/ui';

export type RunHistoryStateKey = 'running' | 'failed' | 'done' | 'stopped' | 'waiting' | 'queued';

export type RunHistoryState = {
  readonly key: RunHistoryStateKey;
  readonly label: string;
  readonly dot: DotState;
};

type Params = {
  readonly run: WorkflowRunHistoryRow;
  readonly isEnded: boolean;
};

const STATES: Readonly<Record<RunHistoryStateKey, RunHistoryState>> = {
  running: { key: 'running', label: 'Running', dot: 'running' },
  failed: { key: 'failed', label: 'Failed', dot: 'failed' },
  done: { key: 'done', label: 'Done', dot: 'done' },
  stopped: { key: 'stopped', label: 'Stopped', dot: 'idle' },
  waiting: { key: 'waiting', label: NAMES.needsYou, dot: 'needsYou' },
  queued: { key: 'queued', label: 'Not started', dot: 'idle' },
};

type LeadParams = {
  readonly lead: WorkflowRunLeadFacts;
};

type EndedParams = LeadParams & {
  readonly isEnded: boolean;
};

const isSpent = ({ lead }: LeadParams): boolean =>
  lead.remainingUsd !== null && Math.round(lead.remainingUsd * 100) <= 0;

const isPausedAtLimit = ({ lead }: LeadParams): boolean =>
  (lead.phase === 'blocked' && isAutoBudgetBlock({ reason: lead.blockedReason })) ||
  (lead.phase !== 'blocked' && isSpent({ lead }));

const leadStateOf = ({ lead }: LeadParams): LeadStopState =>
  leadStopOf({
    phase: lead.phase,
    isRootTurnLive: lead.isTurnLive,
    isPlanReady: false,
    isAsking: lead.isAsking,
    isPausedAtLimit: isPausedAtLimit({ lead }),
  });

const leadHistoryState = ({ lead, isEnded }: EndedParams): RunHistoryState => {
  const stop = leadStateOf({ lead });
  const run = runStateOf({
    status: 'running',
    isLive: false,
    isAsking: false,
    isClosed: false,
    isEnded,
    lead: stop,
  });
  switch (run) {
    case 'running':
      return STATES.running;
    case 'needsYou':
      return stop.reason === 'failed' ? STATES.failed : STATES.waiting;
    case 'stopped':
      return STATES.stopped;
    case 'over':
      return STATES.done;
    case 'queued':
      return STATES.queued;
    default: {
      const exhaustive: never = run;
      return exhaustive;
    }
  }
};

const isDone = ({ run }: Pick<Params, 'run'>): boolean => {
  if (run.executionMode === 'dynamic') {
    return run.orchestrationOutcome === 'done';
  }
  return run.stepCount > 0 && run.finishedSteps >= run.stepCount;
};

export const runHistoryState = ({ run, isEnded }: Params): RunHistoryState => {
  if (run.lead !== null) {
    return leadHistoryState({ lead: run.lead, isEnded });
  }
  if (run.runningSteps > 0) {
    return STATES.running;
  }
  if (run.failedSteps > 0 || run.orchestrationOutcome === 'blocked') {
    return STATES.failed;
  }
  if (isDone({ run })) {
    return STATES.done;
  }
  if (run.stoppedSteps > 0) {
    return STATES.stopped;
  }
  if (run.startedSteps === 0) {
    return STATES.queued;
  }
  return STATES.waiting;
};
