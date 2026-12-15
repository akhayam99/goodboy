import { historyEntryOf } from '../../../features/voice/historyEntryOf';
import type { GetFn, SetFn } from './types';
import { writeHistory } from './writeHistory';

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly planId: string;
};

export const syncPlanHistory = async ({ set, get, planId }: Params): Promise<boolean> => {
  const plan = get().voicePlan;
  if (plan === null || plan.id !== planId) {
    return false;
  }
  const previous = get().voiceHistory.find((entry) => entry.id === planId);
  const entry = historyEntryOf({
    plan,
    createdAt: previous?.createdAt ?? new Date().toISOString(),
  });
  return writeHistory({ set, get, entry });
};
