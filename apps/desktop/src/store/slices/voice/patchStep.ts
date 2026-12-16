import type { PlanStatus, PlanStep } from '../../../features/commands/plan';
import type { SetFn } from './types';

type PatchParams = {
  readonly set: SetFn;
  readonly planId: string;
  readonly index: number;
  readonly patch: Partial<PlanStep>;
};

type StatusParams = {
  readonly steps: ReadonlyArray<PlanStep>;
  readonly current: PlanStatus;
};

const planStatusOf = ({ steps, current }: StatusParams): PlanStatus => {
  if (current === 'cancelled') {
    return 'cancelled';
  }
  if (steps.some((step) => step.status === 'needs')) {
    return 'needs';
  }
  if (steps.some((step) => step.status === 'running' || step.status === 'waiting')) {
    return 'running';
  }
  return steps.some((step) => step.status === 'failed') ? 'failed' : 'done';
};

export const patchStep = ({ set, planId, index, patch }: PatchParams): void => {
  set((state) => {
    const plan = state.voicePlan;
    if (plan === null || plan.id !== planId) {
      return {};
    }
    const steps = plan.steps.map((step) => (step.index === index ? { ...step, ...patch } : step));
    return { voicePlan: { ...plan, steps, status: planStatusOf({ steps, current: plan.status }) } };
  });
};
