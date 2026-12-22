import { isConfirmExpired } from '../../../features/voice/isConfirmExpired';
import type { SetFn, StepTargetParams } from './types';

type Deps = {
  readonly set: SetFn;
};

export const renewConfirmWait =
  ({ set }: Deps) =>
  ({ planId, stepIndex }: StepTargetParams): void => {
    set((state) => {
      const wait = state.voiceConfirmWait;
      if (
        wait === null ||
        wait.planId !== planId ||
        wait.stepIndex !== stepIndex ||
        isConfirmExpired({ askedAt: wait.askedAt, now: Date.now() })
      ) {
        return {};
      }
      return { voiceConfirmWait: { ...wait, askedAt: Date.now() } };
    });
  };
