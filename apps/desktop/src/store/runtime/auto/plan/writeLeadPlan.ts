import {
  isLeadPlanOnlyDrops,
  leadPlanMarkdownOf,
  type LeadPlan,
  type LeadPlanChange,
  leadPlanOwnerIdOf,
} from '@goodboy/core/auto';
import { ARTIFACT_SCHEMA_VERSION } from '@goodboy/core/artifacts';
import {
  artifactRevisionWriteStatements,
  insertArtifact,
  registerAutoArtifact,
  removeArtifact,
  type AutoTree,
  type Database,
} from '@goodboy/db';
import { brandId, type ArtifactId, type AutoDelegationId } from '@goodboy/types';
import { clustersOf } from './clustersOf';
import type { LeadPlanRecord } from './readLeadPlan';

export type CreateLeadPlanParams = Readonly<{
  db: Database;
  tree: AutoTree;
  artifactId: ArtifactId;
  title: string;
  plan: LeadPlan;
  nowMs: number;
}>;

type OwnerParams = {
  readonly artifactId: ArtifactId;
};

const leadPlanOwnerOf = ({ artifactId }: OwnerParams): AutoDelegationId =>
  brandId<AutoDelegationId>({ value: leadPlanOwnerIdOf({ artifactId }) });

export const createLeadPlan = async ({
  db,
  tree,
  artifactId,
  title,
  plan,
  nowMs,
}: CreateLeadPlanParams): Promise<void> => {
  await insertArtifact({
    db,
    input: {
      id: artifactId,
      sessionId: tree.sessionId,
      agentId: tree.rootAgentId,
      kind: 'plan',
      schemaVersion: ARTIFACT_SCHEMA_VERSION,
      title,
      sourceFormat: 'markdown',
      sourceText: leadPlanMarkdownOf({ plan }),
      metadata: { clusters: clustersOf({ plan }) },
      note: { author: 'agent', ask: null },
    },
  });
  try {
    await registerAutoArtifact({
      db,
      artifact: {
        artifactId,
        treeId: tree.id,
        kind: 'plan',
        ownerAgentId: tree.rootAgentId,
        ownerDelegationId: leadPlanOwnerOf({ artifactId }),
        ownerRole: 'planner',
        nowMs,
      },
    });
  } catch (error) {
    await removeArtifact({ db, artifactId, kind: 'plan' });
    throw error;
  }
};

export type PatchLeadPlanParams = Readonly<{
  db: Database;
  current: LeadPlanRecord;
  plan: LeadPlan;
  changes: ReadonlyArray<LeadPlanChange>;
  line: string;
  nowMs: number;
}>;

export type PatchLeadPlanOutcome =
  | Readonly<{ kind: 'saved'; revision: number; isApprovalKept: boolean }>
  | Readonly<{ kind: 'stale' }>;

export const patchLeadPlan = async ({
  db,
  current,
  plan,
  changes,
  line,
  nowMs,
}: PatchLeadPlanParams): Promise<PatchLeadPlanOutcome> => {
  const isApprovalKept = current.approval === 'approved' && isLeadPlanOnlyDrops({ changes });
  const next = current.revision + 1;
  const outcome = await db.transaction({
    statements: [
      ...artifactRevisionWriteStatements({
        artifactId: current.artifactId,
        expectedRevision: current.revision,
        kind: 'plan',
        isActiveOnly: true,
        author: 'agent',
        ask: line,
        title: current.title,
        sourceText: leadPlanMarkdownOf({ plan }),
        metadata: { clusters: clustersOf({ plan }) },
        nowMs,
      }),
      ...(isApprovalKept
        ? [
            {
              sql: `UPDATE auto_artifacts SET approved_revision = ?, rev = rev + 1
                WHERE artifact_id = ? AND approval_state = 'approved' AND approved_revision = ?`,
              params: [next, current.artifactId, current.revision],
            },
          ]
        : []),
    ],
  });
  return outcome.status === 'committed'
    ? { kind: 'saved', revision: next, isApprovalKept }
    : { kind: 'stale' };
};
