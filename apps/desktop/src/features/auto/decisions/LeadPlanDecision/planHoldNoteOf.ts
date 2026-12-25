import type { DockPlan } from '../../dockPlanOf';

type Params = {
  readonly plan: Extract<DockPlan, { readonly kind: 'updating' }>;
};

export const planHoldNoteOf = ({ plan }: Params): string => {
  if (plan.by === 'lead') {
    return 'The Lead reads your message';
  }
  return plan.planner?.state === 'awaiting_confirm'
    ? 'The next step changes it'
    : `The Planner works on plan ${plan.version + 1}`;
};
