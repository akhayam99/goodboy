import type { VoiceHistorySource } from '@goodboy/types';
import type { PlanInputStep, ScreenContext } from '../../../features/commands/plan';
import type { SetFn } from './types';

type Params = {
  readonly set: SetFn;
  readonly planId: string;
  readonly utterance: string;
  readonly language: string | null;
  readonly source: VoiceHistorySource;
  readonly isGuessed: boolean;
  readonly steps: ReadonlyArray<PlanInputStep>;
  readonly screen: ScreenContext;
};

export const seedPlan = ({
  set,
  planId,
  utterance,
  language,
  source,
  isGuessed,
  steps,
  screen,
}: Params): void => {
  set({
    voicePlan: {
      id: planId,
      utterance,
      language,
      source,
      ...(isGuessed ? { isGuessed } : {}),
      status: steps.length === 0 ? 'done' : 'running',
      screen,
      steps: steps.map((step, index) => ({
        index,
        commandId: step.commandId,
        raw: step.args,
        status: 'waiting',
        describe: null,
        resolved: null,
        picked: {},
        pending: null,
        isConfirmed: false,
        outcome: null,
        reason: null,
        undoId: null,
        inverse: null,
        seen: null,
      })),
    },
  });
};
