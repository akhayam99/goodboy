import type { LatestOnly } from '../../runtime/state-writes/latestOnly';
import { PLAN_KEY } from './planKey';
import type { CancelPlanParams, GetFn, SetFn } from './types';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly latest: LatestOnly;
};

export const cancelPlan =
  ({ set, get, latest }: Deps) =>
  ({ planId }: CancelPlanParams): void => {
    const plan = get().voicePlan;
    if (plan === null || plan.id !== planId || plan.status === 'cancelled') {
      return;
    }
    latest.cancel({ key: PLAN_KEY });
    const steps = plan.steps.map((step) =>
      step.status === 'waiting' || step.status === 'needs'
        ? { ...step, status: 'skipped' as const, pending: null, reason: 'Cancelled.' }
        : step,
    );
    set({ voicePlan: { ...plan, steps, status: 'cancelled' } });
  };
