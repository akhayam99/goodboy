import { cancelVoiceRun } from './call/cancelVoiceRun';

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

export const createLoopRuns = (): LoopRuns => {
  let current: LoopRun | null = null;
  const abort = (): void => {
    const runId = current?.activeRunId() ?? null;
    if (runId !== null) {
      cancelVoiceRun({ runId });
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
