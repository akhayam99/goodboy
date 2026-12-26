import type { AutoArtifactLedgerRow } from '@goodboy/db';
import { brandId, type AutoDelegationId, type AutoTreeId } from '@goodboy/types';
import { aPlanRow } from '../../../../../features/auto/testing/autoViewFixtures';
import { AUTO_PLAN_ID, PLANNER_ID } from '../u24/autoSceneSeed';
import { STORY_PLAN } from './storyContent';
import { storyPlanBodyOf, type StoryPlanRevision } from './storyPlan';

type Params = {
  readonly revision: StoryPlanRevision;
  readonly treeId: AutoTreeId;
  readonly state: 'needs_approval' | 'approved' | 'revising';
  readonly plannerId: AutoDelegationId;
  readonly reviseId?: AutoDelegationId;
  readonly writtenAt: number;
};

export const storyPlanRowOf = ({
  revision,
  treeId,
  state,
  plannerId,
  reviseId,
  writtenAt,
}: Params): AutoArtifactLedgerRow => {
  const row = aPlanRow({
    approvalState: state,
    revision,
    approvedRevision: state === 'approved' ? revision : null,
    openRevise: reviseId ?? null,
    title: STORY_PLAN.title,
  });
  return {
    ...row,
    sourceText: storyPlanBodyOf({ revision }),
    updatedAt: writtenAt,
    artifact: {
      ...row.artifact,
      artifactId: AUTO_PLAN_ID,
      treeId,
      ownerAgentId: PLANNER_ID,
      ownerDelegationId: brandId<AutoDelegationId>({ value: plannerId }),
      createdAt: writtenAt,
    },
  };
};
