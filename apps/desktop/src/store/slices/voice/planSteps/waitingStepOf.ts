import type { PlanInputStep, PlanStep } from '../../../../features/commands/plan';

type Params = {
  readonly index: number;
  readonly step: PlanInputStep;
};

export const waitingStepOf = ({ index, step }: Params): PlanStep => ({
  index,
  commandId: step.commandId,
  raw: step.args,
  status: 'waiting',
  describe: null,
  resolved: step.resolved ?? null,
  picked: {},
  pending: null,
  isConfirmed: false,
  outcome: null,
  reason: null,
  undoId: null,
  inverse: null,
  seen: null,
  ...(step.onlyIf === undefined ? {} : { onlyIf: step.onlyIf }),
  ...(step.isReworded === true ? { isReworded: true } : {}),
});
