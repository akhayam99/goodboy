import { isStopExitCode } from './isStopExitCode';

export type WorkOutcome = 'ok' | 'error' | 'cancelled' | 'unfinished';

type Params = {
  readonly endedAt: number | null;
  readonly exitCode: number | null;
};

export const workOutcomeOf = ({ endedAt, exitCode }: Params): WorkOutcome => {
  if (endedAt === null || exitCode === null) {
    return 'unfinished';
  }
  if (exitCode === 0) {
    return 'ok';
  }
  return isStopExitCode({ exitCode }) ? 'cancelled' : 'error';
};
