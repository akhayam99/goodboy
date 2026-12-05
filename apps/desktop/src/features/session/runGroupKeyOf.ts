import type { SessionRun } from './sessionRunsOf';

type RunGroupKey = 'needsYou' | 'running' | 'idle' | 'finished' | 'archived';

type RunParams = {
  readonly run: SessionRun;
};

export const runGroupKeyOf = ({ run }: RunParams): RunGroupKey => {
  if (run.isArchived) {
    return 'archived';
  }
  if (run.isFinished) {
    return 'finished';
  }
  if (run.dot === 'needsYou' || run.dot === 'failed') {
    return 'needsYou';
  }
  return run.dot === 'running' ? 'running' : 'idle';
};
