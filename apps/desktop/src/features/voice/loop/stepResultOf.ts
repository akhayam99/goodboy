import type { VoiceToolResult } from '@goodboy/core/voice';
import type { PlanStep } from '../../commands/plan';

type Params = {
  readonly step: PlanStep;
};

const stepResultLineOf = ({ step }: Params): string => {
  const what = step.describe ?? step.commandId;
  if (step.status === 'done') {
    return `Done: ${what}`;
  }
  if (step.status === 'failed') {
    return `Failed: ${step.reason ?? what}`;
  }
  if (step.status === 'skipped') {
    return step.reason ?? 'Skipped';
  }
  return `Not finished: ${what}`;
};

export const stepResultOf = ({ step }: Params): VoiceToolResult => ({
  tool: step.commandId,
  argsLine: `step ${step.index + 1}`,
  text: stepResultLineOf({ step }),
  isUntrusted: typeof step.quoted === 'string',
});
