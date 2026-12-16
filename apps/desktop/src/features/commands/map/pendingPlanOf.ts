import type { SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { planApprovalInViewOf } from '../../auto/chat/planApprovalInViewOf';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
};

export type PendingPlan = {
  readonly planId: string;
  readonly revision: number;
};

export const pendingPlanOf = ({ state, sessionId }: Params): PendingPlan | null => {
  for (const view of state.autoTreeViews?.[sessionId] ?? []) {
    for (const row of view.artifacts) {
      if (planApprovalInViewOf({ view, row })?.state === 'needs_approval') {
        return { planId: row.artifact.artifactId, revision: row.revision };
      }
    }
  }
  return null;
};
