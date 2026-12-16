import { CONFIRM_EXPIRED } from '../../../features/voice/confirmExpired';
import { isConfirmExpired } from '../../../features/voice/isConfirmExpired';
import type { GetFn, StepTargetParams } from './types';

type Deps = {
  readonly get: GetFn;
};

export const expireConfirm =
  ({ get }: Deps) =>
  async ({ planId, stepIndex }: StepTargetParams): Promise<boolean> => {
    const wait = get().voiceConfirmWait;
    if (
      wait === null ||
      wait.planId !== planId ||
      wait.stepIndex !== stepIndex ||
      !isConfirmExpired({ askedAt: wait.askedAt, now: Date.now() })
    ) {
      return false;
    }
    await get().cancelPlan({ planId, reason: CONFIRM_EXPIRED });
    return true;
  };
