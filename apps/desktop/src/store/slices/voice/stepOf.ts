import type { PlanStep } from '../../../features/commands/plan';
import type { GetFn } from './types';

type Params = {
  readonly get: GetFn;
  readonly planId: string;
  readonly index: number;
};

export const stepOf = ({ get, planId, index }: Params): PlanStep | null => {
  const plan = get().voicePlan;
  return plan !== null && plan.id === planId ? (plan.steps[index] ?? null) : null;
};
