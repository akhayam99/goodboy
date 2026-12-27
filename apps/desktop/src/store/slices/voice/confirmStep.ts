import { isConfirmExpired } from '../../../features/voice/isConfirmExpired';
import { expirePlan } from './expirePlan';
import type { PlanPorts } from './planPorts';
import { patchStep } from './patchStep';
import { runVoicePlan } from './runVoicePlan';
import { stepOf } from './stepOf';
import type { GetFn, SetFn, StepTargetParams } from './types';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly planPorts: PlanPorts;
};

export const confirmStep =
  ({ set, get, planPorts }: Deps) =>
  async ({ planId, stepIndex }: StepTargetParams): Promise<void> => {
    const step = stepOf({ get, planId, index: stepIndex });
    const run = planPorts.of({ planId });
    if (step === null || run === null || step.pending?.kind !== 'confirm') {
      return;
    }
    const wait = get().voiceConfirmWait;
    const isOwnWait = wait !== null && wait.planId === planId && wait.stepIndex === stepIndex;
    if (isOwnWait && isConfirmExpired({ askedAt: wait.askedAt, now: Date.now() })) {
      await expirePlan({ get, planId });
      return;
    }
    set({ voiceAskedAbout: null });
    if (isOwnWait) {
      set({ voiceConfirmWait: null });
    }
    patchStep({
      set,
      planId,
      index: stepIndex,
      patch: {
        status: 'waiting',
        pending: null,
        isConfirmed: true,
        askedText: step.pending.text,
      },
    });
    for (const { index, text, args, seen } of step.pending.covers ?? []) {
      patchStep({ set, planId, index, patch: { grant: { text, args, seen } } });
    }
    await runVoicePlan({ set, get, planId, fromIndex: stepIndex, run });
  };
