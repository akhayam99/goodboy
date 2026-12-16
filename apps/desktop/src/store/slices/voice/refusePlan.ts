import type { SetFn } from './types';

type Params = {
  readonly set: SetFn;
  readonly planId: string;
  readonly reason: string;
};

export const refusePlan = ({ set, planId, reason }: Params): void => {
  set((state) => {
    const plan = state.voicePlan;
    if (plan === null || plan.id !== planId) {
      return {};
    }
    const steps = plan.steps.map((step) => ({
      ...step,
      status: 'skipped' as const,
      reason,
    }));
    return { voicePlan: { ...plan, steps, status: 'failed' as const } };
  });
};
