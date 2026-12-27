import type { VoiceHistorySource } from '@goodboy/types';
import type { PlanInputStep, ScreenContext } from '../../../features/commands/plan';
import type { SetFn } from './types';
import { waitingStepOf } from './planSteps/waitingStepOf';

type Params = {
  readonly set: SetFn;
  readonly planId: string;
  readonly utterance: string;
  readonly language: string | null;
  readonly source: VoiceHistorySource;
  readonly steps: ReadonlyArray<PlanInputStep>;
  readonly screen: ScreenContext;
};

export const seedPlan = ({
  set,
  planId,
  utterance,
  language,
  source,
  steps,
  screen,
}: Params): void => {
  set({
    voiceAskedAbout: null,
    voicePlan: {
      id: planId,
      utterance,
      language,
      source,
      status: steps.length === 0 ? 'done' : 'running',
      screen,
      steps: steps.map((step, index) => waitingStepOf({ index, step })),
    },
  });
};
