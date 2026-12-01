import type { AutoRefusalCode } from '@goodboy/core/auto';
import { approveAutoArtifact, type AutoApproveOutcome, type Database } from '@goodboy/db';
import type { ArtifactId } from '@goodboy/types';

type StoppedRevise = Extract<AutoApproveOutcome, { kind: 'approved' }>['stoppedRevise'];

export type ApproveArtifactParams = Readonly<{
  db: Database;
  artifactId: ArtifactId;
  expectedRevision: number;
  stopReason?: string;
}>;

export type ApproveArtifactOutcome =
  | Readonly<{ kind: 'approved'; revision: number; stoppedRevise: StoppedRevise }>
  | Readonly<{ kind: 'already_approved'; revision: number }>
  | Readonly<{ kind: 'refused'; code: AutoRefusalCode; latestRevision: number | null }>;

export const approveArtifact = async ({
  db,
  artifactId,
  expectedRevision,
  stopReason,
}: ApproveArtifactParams): Promise<ApproveArtifactOutcome> => {
  const outcome = await approveAutoArtifact({
    db,
    artifactId,
    expectedRevision,
    ...(stopReason !== undefined && { stopReason }),
  });
  switch (outcome.kind) {
    case 'approved':
      return {
        kind: 'approved',
        revision: outcome.revision,
        stoppedRevise: outcome.stoppedRevise,
      };
    case 'already_approved':
      return { kind: 'already_approved', revision: outcome.revision };
    case 'unknown':
      return { kind: 'refused', code: 'artifact_unknown', latestRevision: null };
    case 'revising':
      return { kind: 'refused', code: 'artifact_revising', latestRevision: outcome.revision };
    case 'stale_revision':
      return { kind: 'refused', code: 'stale_revision', latestRevision: outcome.revision };
    case 'consumed':
      return { kind: 'refused', code: 'artifact_consumed', latestRevision: outcome.revision };
    case 'discarded':
      return { kind: 'refused', code: 'artifact_discarded', latestRevision: outcome.revision };
    default: {
      const unreachable: never = outcome;
      return unreachable;
    }
  }
};
