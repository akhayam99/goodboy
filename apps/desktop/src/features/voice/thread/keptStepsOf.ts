import type { VoiceHistoryStepEntry } from '../../../store/slices/voice/state';
import { commandNameOf } from '../commandNameOf';
import { hasConsentRead } from '../privateReads/hasConsentRead';
import type { PrivateReadId } from '../privateReads/privateReadTypes';
import { stepNotKeptLineOf } from '../privateReads/stepNotKeptLineOf';

type Params = {
  readonly steps: ReadonlyArray<VoiceHistoryStepEntry>;
  readonly reads: ReadonlyArray<PrivateReadId>;
};

export const keptStepsOf = ({ steps, reads }: Params): ReadonlyArray<VoiceHistoryStepEntry> => {
  const line = stepNotKeptLineOf({ reads });
  const isNameOnly = hasConsentRead({ reads });
  return steps.map(({ askedText: _askedText, ...step }): VoiceHistoryStepEntry => {
    if (step.status === 'done' || step.status === 'undone') {
      return isNameOnly ? { ...step, text: commandNameOf({ commandId: step.commandId }) } : step;
    }
    return {
      ...step,
      text: line,
      reason: step.status === 'failed' ? line : step.reason,
    };
  });
};
