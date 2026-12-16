import type { PlanPorts } from './planPorts';
import { reopenFailedStep } from './reopenFailedStep';
import { runVoicePlan } from './runVoicePlan';
import { stepOf } from './stepOf';
import type { GetFn, SetFn, StepTargetParams } from './types';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly planPorts: PlanPorts;
};

export const retryStep =
  ({ set, get, planPorts }: Deps) =>
  async ({ planId, stepIndex }: StepTargetParams): Promise<void> => {
    const step = stepOf({ get, planId, index: stepIndex });
    const run = planPorts.of({ planId });
    if (step === null || run === null || step.status !== 'failed' || !run.isCurrent()) {
      return;
    }
    reopenFailedStep({ set, planId, stepIndex });
    await runVoicePlan({ set, get, planId, fromIndex: stepIndex, run });
  };
