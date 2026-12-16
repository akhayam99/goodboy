import { pendingPlanOf, type PendingPlan } from './pendingPlanOf';
import type { PlanParams } from './planParams';

export const onePlanOf = ({ args, state }: PlanParams): PendingPlan | null => {
  const plans = pendingPlanOf({ state, sessionId: args.session, lead: args.lead });
  return plans.length === 1 ? (plans[0] ?? null) : null;
};
