import type { PlanInputStep } from './plan';

type Params = {
  readonly step: PlanInputStep;
};

const NEW_IDS: ReadonlyMap<string, string> = new Map([
  ['agent.close', 'agent.done'],
  ['agent.markAutoFinished', 'agent.done'],
]);

export const currentStepOf = ({ step }: Params): PlanInputStep => ({
  ...step,
  commandId: NEW_IDS.get(step.commandId) ?? step.commandId,
});
