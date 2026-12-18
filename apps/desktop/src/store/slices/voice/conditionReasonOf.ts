import type { PlanStep } from '../../../features/commands/plan';

type Params = {
  readonly step: PlanStep;
  readonly steps: ReadonlyArray<PlanStep>;
};

export const conditionReasonOf = ({ step, steps }: Params): string | null => {
  const condition = step.onlyIf;
  if (condition === undefined) {
    return null;
  }
  const number = condition.index + 1;
  const earlier = steps.find((candidate) => candidate.index === condition.index);
  if (condition.outcome === 'ok') {
    return earlier?.status === 'done' ? null : `Skipped: step ${number} did not finish.`;
  }
  return earlier?.status === 'failed' ? null : `Skipped: step ${number} did not fail.`;
};
