import { planApprovalInViewOf } from '../../auto/chat/planApprovalInViewOf';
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
    const isLeadReading = (state.autoTreeViews?.[args.session] ?? []).some((view) =>
      view.artifacts.some((row) => planApprovalInViewOf({ view, row })?.state === 'reading'),
    );
    return {
      reason: isLeadReading
        ? 'The Lead is reading your message about the plan. Wait for its answer.'
        : 'No plan is waiting for approval.',
    };
  }
  if (plans.length === 1) {
    return null;
  }
  const titles = plans.map((plan) => `"${plan.title}"`).join(', ');
  return {
    reason: `This Lead has ${plans.length} plans waiting: ${titles}. Open the session to pick one.`,
  };
};
