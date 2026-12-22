import type { SessionRun } from './sessionRunsOf';

export type SessionRunCounts = Readonly<{
  runs: number;
  runningRuns: number;
  waitingRuns: number;
}>;

type Params = {
  readonly runs: ReadonlyArray<SessionRun>;
};

export const sessionRunCountsOf = ({ runs }: Params): SessionRunCounts => {
  const live = runs.filter((run) => !run.isArchived);
  return {
    runs: live.length,
    runningRuns: live.filter((run) => run.run === 'running').length,
    waitingRuns: live.filter((run) => run.run === 'needsYou').length,
  };
};
