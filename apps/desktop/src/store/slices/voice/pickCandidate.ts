import type { PlanPorts } from './planPorts';
import { patchStep } from './patchStep';
import { runVoicePlan } from './runVoicePlan';
import { stepOf } from './stepOf';
import type { GetFn, PickCandidateParams, SetFn } from './types';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly planPorts: PlanPorts;
};

export const pickCandidate =
  ({ set, get, planPorts }: Deps) =>
  async ({ planId, stepIndex, candidateIndex }: PickCandidateParams): Promise<void> => {
    const step = stepOf({ get, planId, index: stepIndex });
    const run = planPorts.of({ planId });
    const pending = step?.pending ?? null;
    if (step === null || run === null || pending === null || pending.kind !== 'clarify') {
      return;
    }
    const candidate = pending.candidates[candidateIndex];
    if (candidate === undefined) {
      return;
    }
    patchStep({
      set,
      planId,
      index: stepIndex,
      patch: {
        status: 'waiting',
        pending: null,
        askedQuestion: pending.question,
        picked: { ...step.picked, [pending.argName]: candidate.value },
      },
    });
    await runVoicePlan({ set, get, planId, fromIndex: stepIndex, run });
  };
