import type { SessionRun } from './sessionRunsOf';

export type BranchGroupRuns = Readonly<{
  active: ReadonlyArray<SessionRun>;
  finished: ReadonlyArray<SessionRun>;
  archived: ReadonlyArray<SessionRun>;
}>;

type Params = {
  readonly runs: ReadonlyArray<SessionRun>;
};

export const branchGroupRunsOf = ({ runs }: Params): BranchGroupRuns => ({
  active: runs.filter((run) => !run.isFinished && !run.isArchived),
  finished: runs.filter((run) => run.isFinished && !run.isArchived),
  archived: runs.filter((run) => run.isArchived),
});
