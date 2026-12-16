import type { ResolvedArgs } from '../resolvedArgs';
import { onePlanOf } from './onePlanOf';
import type { PlanParams } from './planParams';

export const planSeenOf = ({ args, state }: PlanParams): ResolvedArgs => {
  const plan = onePlanOf({ args, state });
  return plan === null ? {} : { planId: plan.planId, revision: plan.revision };
};
