import type { Agent, PlanWithCount } from '@goodboy/types';
import { PLAN_REVISING_REASON, type PlanRevising } from '../planRevising';

export type PlanCommentGuard = Readonly<{ canSend: boolean; reason: string | null }>;

const ALLOWED: PlanCommentGuard = { canSend: true, reason: null };

const blocked = ({ reason }: { readonly reason: string }): PlanCommentGuard => ({
  canSend: false,
  reason,
});

type Params = {
  readonly plan: PlanWithCount;
  readonly agents: ReadonlyArray<Agent>;
  readonly revising: PlanRevising;
};

export const planCommentGuard = ({ plan, agents, revising }: Params): PlanCommentGuard => {
  const planner = agents.find((agent) => agent.id === plan.agentId);
  if (planner === undefined || planner.deletedAt != null) {
    return blocked({ reason: "The planner is gone, so comments can't be sent." });
  }
  if (revising.kind === 'revising') {
    return blocked({ reason: PLAN_REVISING_REASON });
  }
  if (plan.status === 'consumed' || plan.consumptionCount > 0) {
    return blocked({ reason: "This plan already ran. Comments can't change it." });
  }
  if (plan.status !== 'active') {
    return blocked({ reason: "This plan was replaced. Comments can't change it." });
  }
  if (planner.status === 'running') {
    return blocked({ reason: 'The planner is still working. Send once it finishes.' });
  }
  return ALLOWED;
};
