import { effectiveApproval, levelGateOf } from '@goodboy/core/auto';
import type { AutoTreeView } from '../../store/slices/auto-view/state';
import { dockPlanOf } from './dockPlanOf';

type Params = {
  readonly view: AutoTreeView;
};

export const isAutoPlanStartedOf = ({ view }: Params): boolean => {
  if (
    view.level !== undefined &&
    levelGateOf({ level: view.level, decision: { kind: 'permission', action: 'approvePlan' } }) ===
      'free'
  ) {
    return true;
  }
  const plan = dockPlanOf({ view });
  if (plan === null) {
    return false;
  }
  const { artifact, revision } = plan.row;
  return (
    effectiveApproval({
      approvalState: artifact.approvalState,
      approvedRevision: artifact.approvedRevision,
      revision,
      openReviseDelegationId: artifact.openReviseDelegationId,
    }) === 'approved'
  );
};
