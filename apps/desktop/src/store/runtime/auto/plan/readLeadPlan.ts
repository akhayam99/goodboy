import {
  effectiveApproval,
  leadPlanApproachOf,
  leadPlanDroppedOf,
  type AutoApprovalView,
  type LeadPlan,
  type LeadPlanStep,
  isLeadPlanOwner,
} from '@goodboy/core/auto';
import {
  getArtifact,
  listArtifactRevisions,
  listAutoArtifacts,
  type AutoTree,
  type Database,
} from '@goodboy/db';
import type { ArtifactId, ImplementationCluster } from '@goodboy/types';

export type LeadPlanRecord = Readonly<{
  artifactId: ArtifactId;
  title: string;
  revision: number;
  approval: AutoApprovalView;
  plan: LeadPlan;
  lastChange: string | null;
}>;

export type ReadLeadPlanParams = Readonly<{
  db: Database;
  tree: Pick<AutoTree, 'id' | 'rootAgentId'>;
}>;

type StepParams = {
  readonly cluster: ImplementationCluster;
};

const leadStepOf = ({ cluster }: StepParams): LeadPlanStep | null => {
  if (cluster.id === undefined) {
    return null;
  }
  return {
    id: cluster.id,
    title: cluster.title,
    task: cluster.instructions,
    after: cluster.after ?? [],
  };
};

export const readLeadPlan = async ({
  db,
  tree,
}: ReadLeadPlanParams): Promise<LeadPlanRecord | null> => {
  const registered = (await listAutoArtifacts({ db, treeId: tree.id }))
    .filter(
      (artifact) =>
        artifact.kind === 'plan' &&
        isLeadPlanOwner({ ownerDelegationId: artifact.ownerDelegationId }),
    )
    .sort((left, right) => right.createdAt - left.createdAt);
  for (const entry of registered) {
    const artifact = await getArtifact({ db, artifactId: entry.artifactId });
    if (artifact === null || artifact.kind !== 'plan' || artifact.status !== 'active') {
      continue;
    }
    const latest =
      artifact.revision > 1
        ? (await listArtifactRevisions({ db, artifactId: artifact.id }))[0]
        : undefined;
    return {
      artifactId: artifact.id,
      lastChange: latest?.ask ?? null,
      title: artifact.title,
      revision: artifact.revision,
      approval: effectiveApproval({
        approvalState: entry.approvalState,
        approvedRevision: entry.approvedRevision,
        revision: artifact.revision,
        openReviseDelegationId: entry.openReviseDelegationId,
      }),
      plan: {
        approach: leadPlanApproachOf({ sourceText: artifact.sourceText }),
        dropped: leadPlanDroppedOf({ sourceText: artifact.sourceText }),
        steps: (artifact.metadata.clusters ?? []).flatMap((cluster) => {
          const step = leadStepOf({ cluster });
          return step === null ? [] : [step];
        }),
      },
    };
  }
  return null;
};
