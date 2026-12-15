import type { Plan, PlanStep } from '../plan';

type Params = {
  readonly plan: Plan | null;
  readonly kind: 'confirm' | 'clarify';
};

export type VoiceStep = {
  readonly plan: Plan;
  readonly step: PlanStep;
};

export const voiceStepOf = ({ plan, kind }: Params): VoiceStep | null => {
  if (plan === null) {
    return null;
  }
  const step = plan.steps.find((candidate) => candidate.pending?.kind === kind);
  return step === undefined ? null : { plan, step };
};
