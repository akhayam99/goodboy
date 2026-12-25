import type { ProviderStandIn } from '../../../features/providers/failure/providerFailureTypes';
import { cancelVoiceRun } from './call/cancelVoiceRun';

export type LoopRun = {
  readonly activeRunId: () => string | null;
};

type StartParams = {
  readonly run: LoopRun;
};

type StandInParams = {
  readonly standIn: ProviderStandIn;
};

export type LoopRuns = {
  readonly start: (params: StartParams) => void;
  readonly abort: () => void;
  readonly isNewStandIn: (params: StandInParams) => boolean;
};

export const createLoopRuns = (): LoopRuns => {
  let current: LoopRun | null = null;
  let toldStandIn: string | null = null;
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
    isNewStandIn: ({ standIn }) => {
      const key = JSON.stringify([standIn.out.providerId, standIn.out.cause, standIn.answeredBy]);
      const isNew = key !== toldStandIn;
      toldStandIn = key;
      return isNew;
    },
  };
};
