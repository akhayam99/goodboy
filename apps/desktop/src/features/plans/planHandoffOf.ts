import type { PlanWithCount } from '@goodboy/types';
import type { AutoTreeView } from '../../store/slices/auto-view/state';

export type PlanHandoff = 'none' | 'auto-approved';

type Params = Readonly<{
  plan: Pick<PlanWithCount, 'id' | 'status' | 'consumptionCount'>;
  views?: ReadonlyArray<AutoTreeView>;
}>;

type ApprovedParams = Readonly<{
  plan: Pick<PlanWithCount, 'id'>;
  views: ReadonlyArray<AutoTreeView>;
}>;

const isApprovedByAuto = ({ plan, views }: ApprovedParams): boolean =>
  views.some((view) =>
    view.artifacts.some(
      (row) =>
        row.artifact.kind === 'plan' &&
        row.artifact.artifactId === plan.id &&
        row.artifact.approvalState === 'approved',
    ),
  );

export const planHandoffOf = ({ plan, views = [] }: Params): PlanHandoff => {
  if (plan.status !== 'active' || plan.consumptionCount > 0) {
    return 'none';
  }
  return isApprovedByAuto({ plan, views }) ? 'auto-approved' : 'none';
};
