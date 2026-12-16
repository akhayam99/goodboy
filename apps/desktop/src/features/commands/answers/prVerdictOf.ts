import type { PullRequestRead } from './prReadOf';

type Params = {
  readonly read: PullRequestRead;
  readonly label: string;
};

const passedLineOf = ({ read, label }: Params): string => {
  if (read.total === 1) {
    return `Yes: the one check passed on ${label}`;
  }
  return read.total > 1
    ? `Yes: all ${read.total} checks passed on ${label}`
    : `Yes: checks passed on ${label}`;
};

export const prVerdictOf = ({ read, label }: Params): string => {
  if (read.checksState === 'failing') {
    return read.failingCount === null
      ? `No: checks failing on ${label}`
      : `No: ${read.failingCount} of ${read.total} checks failing on ${label}`;
  }
  if (read.checksState === 'running') {
    return read.runningCount === null || read.passedCount === null
      ? `Not yet: checks still running on ${label}`
      : `Not yet: ${read.passedCount} of ${read.total} checks passed on ${label}, ${read.runningCount} still running`;
  }
  return read.checksState === 'passed'
    ? passedLineOf({ read, label })
    : `No checks reported on ${label}`;
};
