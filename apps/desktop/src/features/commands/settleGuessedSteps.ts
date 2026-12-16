import { isConfirmVerbMiss } from './isConfirmVerbMiss';
import type { PlanInputStep } from './plan';
import type { AnyVoiceCommand } from './voiceCommand';

type Params = {
  readonly text: string;
  readonly steps: ReadonlyArray<PlanInputStep>;
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
};

type StepParams = {
  readonly step: PlanInputStep;
};

const keyOf = ({ step }: StepParams): string => `${step.commandId} ${JSON.stringify(step.args)}`;

export const settleGuessedSteps = ({
  text,
  steps,
  commands,
}: Params): ReadonlyArray<PlanInputStep> | null => {
  const once = steps.filter(
    (step, index) => index === 0 || keyOf({ step }) !== keyOf({ step: steps[index - 1] ?? step }),
  );
  return isConfirmVerbMiss({ text, steps: once, commands }) ? null : once;
};
