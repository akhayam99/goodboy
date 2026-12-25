import { SKIPPED_BY_FAILURE } from './skippedByFailure';
import type { SetFn, StepTargetParams } from './types';

type Params = StepTargetParams & {
  readonly set: SetFn;
};

export const reopenFailedStep = ({ set, planId, stepIndex }: Params): void => {
  set((state) => {
    const plan = state.voicePlan;
    if (plan === null || plan.id !== planId || plan.status === 'cancelled') {
      return {};
    }
    const steps = plan.steps.map((candidate) => {
      if (candidate.index === stepIndex) {
        return {
          ...candidate,
          status: 'waiting' as const,
          reason: null,
          pending: null,
          isConfirmed: false,
          grant: null,
          outcome: null,
          undoId: null,
          seen: null,
        };
      }
      return candidate.index > stepIndex &&
        candidate.status === 'skipped' &&
        (candidate.reason === SKIPPED_BY_FAILURE || candidate.onlyIf !== undefined)
        ? {
            ...candidate,
            status: 'waiting' as const,
            reason: null,
            isConfirmed: false,
            grant: null,
          }
        : candidate;
    });
    return { voicePlan: { ...plan, steps, status: 'running' as const } };
  });
};
