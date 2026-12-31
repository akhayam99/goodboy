import { isStopExitCode } from './isStopExitCode';
import type { ScriptRunStatus } from './scripts';

type Params = {
  readonly exitCode: number;
};

export const endedRunStatusOf = ({
  exitCode,
}: Params): Extract<ScriptRunStatus, 'ok' | 'error' | 'cancelled'> => {
  if (exitCode === 0) {
    return 'ok';
  }
  return isStopExitCode({ exitCode }) ? 'cancelled' : 'error';
};
