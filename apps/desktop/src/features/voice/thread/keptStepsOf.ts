import type { VoiceHistoryStep, VoiceTurnItem } from '@goodboy/types';
import { hasMailRead } from './hasMailRead';
import { MAIL_STEP_NOT_KEPT } from './MAIL_STEP_NOT_KEPT';

type Params = {
  readonly steps: ReadonlyArray<VoiceHistoryStep>;
  readonly items: ReadonlyArray<VoiceTurnItem>;
};

export const keptStepsOf = ({ steps, items }: Params): ReadonlyArray<VoiceHistoryStep> => {
  if (!hasMailRead({ items })) {
    return steps;
  }
  return steps.map(({ askedText: _askedText, ...step }): VoiceHistoryStep => {
    if (step.status === 'done' || step.status === 'undone') {
      return step;
    }
    return {
      ...step,
      text: MAIL_STEP_NOT_KEPT,
      reason: step.status === 'failed' ? MAIL_STEP_NOT_KEPT : step.reason,
    };
  });
};
