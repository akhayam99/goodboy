import type { ProviderLimits } from '@goodboy/types';

type Params = {
  readonly saidResetAtMs: number | null;
  readonly limits: ProviderLimits | undefined;
  readonly nowMs: number;
};

export const limitResetAtOf = ({ saidResetAtMs, limits, nowMs }: Params): number | null => {
  const resets = (limits?.windows ?? []).flatMap((window) => {
    const isSharedByModels = window.model === null && window.kind !== 'weeklyModel';
    if (!isSharedByModels || window.status !== 'reached' || window.resetsAt === null) {
      return [];
    }
    const resetAtMs = Date.parse(window.resetsAt);
    return resetAtMs > nowMs ? [resetAtMs] : [];
  });
  return resets.length > 0 ? Math.max(...resets) : saidResetAtMs;
};
