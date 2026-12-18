import { historyEntryOf } from '../../../features/voice/historyEntryOf';
import type { LatestOnly } from '../../runtime/state-writes/latestOnly';
import { PLAN_KEY } from './planKey';
import { stopLoop } from './stopLoop';
import type { CancelPlanParams, GetFn, SetFn } from './types';
import { writeHistory } from './writeHistory';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly latest: LatestOnly;
};

export const cancelPlan =
  ({ set, get, latest }: Deps) =>
  async ({ planId, reason = 'Cancelled.' }: CancelPlanParams): Promise<void> => {
    const plan = get().voicePlan;
    if (plan === null || plan.id !== planId || plan.status === 'cancelled') {
      return;
    }
    latest.cancel({ key: PLAN_KEY });
    const steps = plan.steps.map((step) =>
      step.status === 'waiting' || step.status === 'needs'
        ? { ...step, status: 'skipped' as const, pending: null, reason }
        : step,
    );
    const cancelled = { ...plan, steps, status: 'cancelled' as const };
    const previous = get().voiceHistory.find((entry) => entry.id === planId);
    await writeHistory({
      set,
      get,
      entry: historyEntryOf({
        plan: cancelled,
        createdAt: previous?.createdAt ?? new Date().toISOString(),
      }),
    });
    stopLoop({ set, get, text: reason, planId });
    set((state) => ({
      ...(state.voicePlan?.id === planId ? { voicePlan: cancelled } : {}),
      ...(state.voiceConfirmWait?.planId === planId ? { voiceConfirmWait: null } : {}),
    }));
  };
