import { NAMES } from '../../shared/utils/names';
import type { ArtifactComment, PlanWithCount } from '@goodboy/types';
import { PLANNER_QUESTION_REASON } from './plannerQuestions';
import { NOT_REVISING, PLAN_REVISING_REASON, type PlanRevising } from './planRevising';

type PlanPrimaryKind = 'run' | 'disabled' | 'none';

export type PlanPrimary = Readonly<{
  kind: PlanPrimaryKind;
  label: string | null;
  reason: string | null;
  isSecondary: boolean;
}>;

type Params = Readonly<{
  plan: Pick<PlanWithCount, 'status' | 'consumptionCount'>;
  drafts: ReadonlyArray<ArtifactComment>;
  revising?: PlanRevising;
  isRunning?: boolean;
  plannerQuestionCount?: number;
  isHeldByAuto?: boolean;
}>;

const NONE: PlanPrimary = { kind: 'none', label: null, reason: null, isSecondary: false };

export const planPrimaryOf = ({
  plan,
  drafts,
  revising = NOT_REVISING,
  isRunning = false,
  plannerQuestionCount = 0,
  isHeldByAuto = false,
}: Params): PlanPrimary => {
  if (isHeldByAuto) {
    return NONE;
  }
  if (revising.kind === 'revising') {
    return {
      kind: 'disabled',
      label: NAMES.runPlan,
      reason: PLAN_REVISING_REASON,
      isSecondary: false,
    };
  }
  if (plan.status !== 'active' || plan.consumptionCount > 0 || isRunning) {
    return NONE;
  }
  if (plannerQuestionCount > 0) {
    return {
      kind: 'disabled',
      label: NAMES.runPlan,
      reason: PLANNER_QUESTION_REASON,
      isSecondary: false,
    };
  }
  return { kind: 'run', label: NAMES.runPlan, reason: null, isSecondary: drafts.length > 0 };
};
