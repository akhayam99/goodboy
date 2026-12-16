import { isConfirmVerbMiss } from './isConfirmVerbMiss';
import type { PlanInputStep } from './plan';
import { retargetIssueStep } from './retargetIssueStep';
import type { AnyVoiceCommand } from './voiceCommand';
import type { AppStore } from '../../store/store';

type Params = {
  readonly text: string;
  readonly steps: ReadonlyArray<PlanInputStep>;
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
  readonly state: AppStore;
};

type StepParams = {
  readonly step: PlanInputStep;
};

const keyOf = ({ step }: StepParams): string => `${step.commandId} ${JSON.stringify(step.args)}`;

export const settleGuessedSteps = ({
  text,
  steps,
  commands,
  state,
}: Params): ReadonlyArray<PlanInputStep> | null => {
  const once = steps
    .filter(
      (step, index) => index === 0 || keyOf({ step }) !== keyOf({ step: steps[index - 1] ?? step }),
    )
    .map((step) => retargetIssueStep({ step, state }));
  return isConfirmVerbMiss({ text, steps: once, commands }) ? null : once;
};
