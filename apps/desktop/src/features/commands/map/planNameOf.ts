import { onePlanOf } from './onePlanOf';
import type { PlanParams } from './planParams';
import { sessionLabelOf } from './sessionLabelOf';

export const planNameOf = ({ args, state }: PlanParams): string => {
  const title = onePlanOf({ args, state })?.title ?? '';
  const session = sessionLabelOf({ state, sessionId: args.session });
  return title === ''
    ? `the plan of the Lead of ${session}`
    : `"${title}" for the Lead of ${session}`;
};
