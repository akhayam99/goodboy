import type { SessionRun } from './sessionRunsOf';

type RunGroupKey = 'needsYou' | 'running' | 'idle' | 'finished' | 'archived';

type RunParams = {
  readonly run: SessionRun;
};

export const runGroupKeyOf = ({ run }: RunParams): RunGroupKey => {
  if (run.isArchived) {
    return 'archived';
  }
  switch (run.run) {
    case 'over':
      return 'finished';
    case 'needsYou':
      return 'needsYou';
    case 'running':
      return 'running';
    case 'queued':
    case 'stopped':
      return 'idle';
    default: {
      const exhaustive: never = run.run;
      return exhaustive;
    }
  }
};
