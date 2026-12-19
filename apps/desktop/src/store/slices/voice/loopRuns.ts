import { formatError } from '@goodboy/ui';
import { invokeCommand } from '../../../shared/lib/invokeCommand';

type RunParams = {
  readonly runId: string | null;
};

export type LoopRun = {
  readonly activeRunId: () => string | null;
};

type StartParams = {
  readonly run: LoopRun;
};

export type LoopRuns = {
  readonly start: (params: StartParams) => void;
  readonly abort: () => void;
};

const cancelRun = ({ runId }: RunParams): void => {
  if (runId === null) {
    return;
  }
  void Promise.resolve(invokeCommand('summarize_cancel', { runId })).catch((error: unknown) =>
    console.warn(`voice coordinator cancel failed: ${formatError(error)}`),
  );
  void Promise.resolve(invokeCommand('voice_warm_cancel', { runId })).catch((error: unknown) =>
    console.warn(`voice warm cancel failed: ${formatError(error)}`),
  );
};

export const createLoopRuns = (): LoopRuns => {
  let current: LoopRun | null = null;
  const abort = (): void => {
    if (current !== null) {
      cancelRun({ runId: current.activeRunId() });
    }
    current = null;
  };
  return {
    start: ({ run }) => {
      abort();
      current = run;
    },
    abort,
  };
};
