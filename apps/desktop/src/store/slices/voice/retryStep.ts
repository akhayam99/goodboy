import type { PlanPorts } from './planPorts';
import { runVoicePlan } from './runVoicePlan';
import { SKIPPED_BY_FAILURE } from './skippedByFailure';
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
    set((state) => {
      const plan = state.voicePlan;
      if (plan === null || plan.id !== planId || plan.status === 'cancelled') {
        return {};
      }
      const steps = plan.steps.map((candidate) => {
        if (candidate.index === stepIndex) {
          return {
            ...candidate,
            status: 'waiting' as const,
            reason: null,
            pending: null,
            isConfirmed: false,
            outcome: null,
            undoId: null,
            seen: null,
          };
        }
        return candidate.index > stepIndex &&
          candidate.status === 'skipped' &&
          candidate.reason === SKIPPED_BY_FAILURE
          ? { ...candidate, status: 'waiting' as const, reason: null }
          : candidate;
      });
      return { voicePlan: { ...plan, steps, status: 'running' as const } };
    });
    await runVoicePlan({ set, get, planId, fromIndex: stepIndex, run });
  };
