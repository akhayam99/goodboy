import type { AgentId, SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { planApprovalInViewOf } from '../../auto/chat/planApprovalInViewOf';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
  readonly lead: AgentId;
};

export type PendingPlan = {
  readonly planId: string;
  readonly revision: number;
  readonly title: string;
};

export const pendingPlanOf = ({ state, sessionId, lead }: Params): ReadonlyArray<PendingPlan> =>
  (state.autoTreeViews?.[sessionId] ?? [])
    .filter((view) => view.tree.rootAgentId === lead)
    .flatMap((view) =>
      view.artifacts
        .filter((row) => planApprovalInViewOf({ view, row })?.state === 'needs_approval')
        .map((row) => ({
          planId: row.artifact.artifactId,
          revision: row.revision,
          title: row.title.trim(),
        })),
    );
