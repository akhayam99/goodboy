import type { PendingStep } from '../../../commands/plan';
import { useAppStore } from '../../../../store';
import { planHereOf } from '../../planHereOf';

type Params = {
  readonly turnId: string;
  readonly stepIndex: number;
};

export type StepAsk = {
  readonly pending: PendingStep | null;
  readonly asked: string | null;
};

export const useStepAsk = ({ turnId, stepIndex }: Params): StepAsk => {
  const pending = useAppStore((state) => {
    const plan = planHereOf({ state });
    const step = plan?.id === turnId ? plan.steps[stepIndex] : undefined;
    return step?.status === 'needs' ? step.pending : null;
  });
  const asked = useAppStore((state) => {
    const live = state.voicePlan?.id === turnId ? state.voicePlan.steps[stepIndex] : undefined;
    const stored = state.voiceTurns[turnId]?.steps.find((step) => step.index === stepIndex);
    return live?.askedText ?? live?.askedQuestion ?? stored?.askedText ?? null;
  });
  return { pending, asked };
};
