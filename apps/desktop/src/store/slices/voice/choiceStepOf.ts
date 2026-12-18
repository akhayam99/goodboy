import type { VoiceHistoryInverse } from '@goodboy/types';
import type { PlanInputStep } from '../../../features/commands/plan';
import type { RawArgs } from '../../../features/commands/rawArgs';

type Params = {
  readonly step: VoiceHistoryInverse | null | undefined;
};

export const choiceStepOf = ({ step }: Params): PlanInputStep | null => {
  if (step === null || step === undefined) {
    return null;
  }
  const args: Record<string, string | number> = {};
  for (const [name, value] of Object.entries(step.args)) {
    if (typeof value === 'object') {
      return null;
    }
    args[name] = value;
  }
  const raw: RawArgs = args;
  return { commandId: step.commandId, args: raw };
};
