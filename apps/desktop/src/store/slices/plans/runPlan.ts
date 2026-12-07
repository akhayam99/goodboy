import type { PlanId, SessionId } from '@goodboy/types';
import { PLAN_REVISING_REASON, planRevisingOf } from '../../../features/plans/planRevising';
import type { GetFn, RunPlanResult, SetFn } from './types';
import { planStartLock } from './planStartLock';

const refused = ({ reason }: { readonly reason: string | null }): RunPlanResult => ({
  kind: 'refused',
  reason,
});

type RunParams = Readonly<{
  sessionId: SessionId;
  planId: PlanId;
}>;

const PLAN_STARTING_REASON = 'This plan is already starting';

export const runPlan = (set: SetFn, get: GetFn) => {
  const runOnce = async ({ sessionId, planId }: RunParams): Promise<RunPlanResult> => {
    const state = get();
    const stored = state.sessionArtifacts[sessionId]?.find((artifact) => artifact.id === planId);
    if (
      stored !== undefined &&
      planRevisingOf({ artifact: stored, turn: state.agentTurnState[stored.agentId] }).kind ===
        'revising'
    ) {
      return refused({ reason: PLAN_REVISING_REASON });
    }
    const agentId = await get().spawnAgent(sessionId, {
      triggeredPlanId: planId,
      kindOverride: 'implementer',
      focus: 'none',
    });
    return { kind: 'started', agentId };
  };
  return async (sessionId: SessionId, planId: PlanId): Promise<RunPlanResult> => {
    if ((get().planStarts[planId] ?? 0) > 0) {
      return refused({ reason: PLAN_STARTING_REASON });
    }
    planStartLock.hold({ set, planId });
    try {
      return await runOnce({ sessionId, planId });
    } finally {
      planStartLock.release({ set, planId });
    }
  };
};
