import { isLeadPlanOwner, type AdmissionArtifactRef } from '@goodboy/core/auto';
import { listAutoArtifactLedger, type Database } from '@goodboy/db';
import type { AutoTreeId } from '@goodboy/types';

export type ApprovedPlansParams = {
  readonly db: Database;
  readonly treeId: AutoTreeId;
};

export const approvedPlansOf = async ({
  db,
  treeId,
}: ApprovedPlansParams): Promise<ReadonlyArray<AdmissionArtifactRef>> => {
  const rows = await listAutoArtifactLedger({ db, treeId });
  return rows
    .filter(
      (row) =>
        row.artifact.kind === 'plan' &&
        !isLeadPlanOwner({ ownerDelegationId: row.artifact.ownerDelegationId }) &&
        row.status === 'active' &&
        row.artifact.approvalState === 'approved' &&
        row.artifact.approvedRevision === row.revision &&
        row.artifact.openReviseDelegationId === null,
    )
    .map((row) => ({ artifactId: row.artifact.artifactId, revision: row.revision }));
};
