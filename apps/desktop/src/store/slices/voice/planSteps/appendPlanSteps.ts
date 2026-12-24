import type { PlanInputStep } from '../../../../features/commands/plan';
import type { SetFn } from '../types';
import { waitingStepOf } from './waitingStepOf';

type Params = {
  readonly set: SetFn;
  readonly planId: string;
  readonly firstIndex: number;
  readonly steps: ReadonlyArray<PlanInputStep>;
};

export const appendPlanSteps = ({ set, planId, firstIndex, steps }: Params): void => {
  set((state) =>
    state.voicePlan === null || state.voicePlan.id !== planId
      ? {}
      : {
          voicePlan: {
            ...state.voicePlan,
            status: 'running',
            steps: [
              ...state.voicePlan.steps,
              ...steps.map((step, offset) => waitingStepOf({ index: firstIndex + offset, step })),
            ],
          },
        },
  );
};
