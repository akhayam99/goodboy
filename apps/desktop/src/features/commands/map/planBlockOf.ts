import type { Blocked } from '../blocked';
import { leadOfOtherSession } from './leadOfOtherSession';
import { pendingPlanOf } from './pendingPlanOf';
import type { PlanParams } from './planParams';

export const planBlockOf = ({ args, state }: PlanParams): Blocked | null => {
  const other = leadOfOtherSession({ args, state });
  if (other !== null) {
    return other;
  }
  const plans = pendingPlanOf({ state, sessionId: args.session, lead: args.lead });
  if (plans.length === 0) {
    return { reason: 'No plan is waiting for approval.' };
  }
  if (plans.length === 1) {
    return null;
  }
  const titles = plans.map((plan) => `"${plan.title}"`).join(', ');
  return {
    reason: `This Lead has ${plans.length} plans waiting: ${titles}. Open the session to pick one.`,
  };
};
