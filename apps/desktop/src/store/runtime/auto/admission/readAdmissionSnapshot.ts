import {
  autoRemainingForGates,
  DEFAULT_AUTO_LEVEL,
  delegationDepthOf,
  isAutoWriterRole,
  LEAD_PERMISSION_PRESETS,
  parseAutoDelegationRole,
  type AdmissionArtifactRef,
  type AdmissionChild,
  type AdmissionParentFacts,
  type AdmissionSnapshot,
} from '@goodboy/core/auto';
import {
  getAutoArtifact,
  getAutoTree,
  listAutoArtifactLedger,
  listAutoAttemptsOfDelegation,
  listAutoDelegations,
  listOpenAutoDelegations,
  readAutoArtifactLiveState,
  readAutoTreeSpend,
  type AutoDelegation,
  type Database,
} from '@goodboy/db';
import { brandId, type ArtifactId, type AutoTreeId } from '@goodboy/types';
import { isRecord } from '@goodboy/types/helpers';
import { ensureRunGuide } from '../../runGuide/ensureRunGuide';
import { readLeadPlan } from '../plan/readLeadPlan';
import { readAdmissionPermissions } from './readAdmissionPermissions';

export type ReadAdmissionSnapshotParams = {
  readonly db: Database;
  readonly treeId: AutoTreeId;
  readonly ownerId: string;
  readonly nowMs: number;
  readonly callerAgentId: string;
  readonly expectedGeneration: number;
  readonly expectedRunId: string;
  readonly children: ReadonlyArray<AdmissionChild>;
  readonly isPlanApprovalRequired: boolean;
};

type ReferencedArtifactIdsParams = {
  readonly children: ReadonlyArray<AdmissionChild>;
};

const referencedArtifactIds = ({
  children,
}: ReferencedArtifactIdsParams): ReadonlyArray<string> => {
  const ids = children.flatMap((child) => [
    ...(child.reviseOf === null ? [] : [child.reviseOf.artifactId]),
    ...child.inputArtifacts.map((ref) => ref.artifactId),
  ]);
  return [...new Set(ids)];
};

type OpenWriterRolesParams = {
  readonly open: ReadonlyArray<AutoDelegation>;
  readonly artifactId: string;
};

const openWriterRolesOf = ({ open, artifactId }: OpenWriterRolesParams): ReadonlyArray<string> =>
  open
    .filter((delegation) => {
      const refs = delegation.request['inputArtifacts'];
      const role = parseAutoDelegationRole({ role: delegation.role });
      return (
        role !== null &&
        isAutoWriterRole({ role }) &&
        Array.isArray(refs) &&
        refs.some((ref) => isRecord(ref) && ref['artifactId'] === artifactId)
      );
    })
    .map((delegation) => delegation.role);

type ApprovedPlansParams = {
  readonly db: Database;
  readonly treeId: AutoTreeId;
  readonly rootAgentId: string | null;
};

const approvedPlansOf = async ({
  db,
  treeId,
  rootAgentId,
}: ApprovedPlansParams): Promise<ReadonlyArray<AdmissionArtifactRef>> => {
  const rows = await listAutoArtifactLedger({ db, treeId });
  return rows
    .filter(
      (row) =>
        row.artifact.kind === 'plan' &&
        row.artifact.ownerAgentId !== rootAgentId &&
        row.status === 'active' &&
        row.artifact.approvalState === 'approved' &&
        row.artifact.approvedRevision === row.revision &&
        row.artifact.openReviseDelegationId === null,
    )
    .map((row) => ({ artifactId: row.artifact.artifactId, revision: row.revision }));
};

type ParentFactsParams = {
  readonly db: Database;
  readonly treeId: AutoTreeId;
  readonly children: ReadonlyArray<AdmissionChild>;
};

const parentFactsOf = async ({
  db,
  treeId,
  children,
}: ParentFactsParams): Promise<ReadonlyArray<AdmissionParentFacts>> => {
  const parentIds = [
    ...new Set(
      children.flatMap((child) =>
        child.substep === undefined || child.substep === null
          ? []
          : [child.substep.parentDelegationId],
      ),
    ),
  ];
  if (parentIds.length === 0) {
    return [];
  }
  const all = await listAutoDelegations({ db, treeId });
  const facts: AdmissionParentFacts[] = [];
  for (const parentId of parentIds) {
    const parent = all.find((delegation) => delegation.id === parentId);
    if (parent === undefined) {
      continue;
    }
    const attempts = await listAutoAttemptsOfDelegation({ db, delegationId: parent.id });
    const latest = attempts.at(-1);
    facts.push({
      delegationId: parent.id,
      state: parent.state,
      generation: parent.generation,
      pausedQuestionId: latest?.state === 'paused' ? latest.questionId : null,
      depth: delegationDepthOf({ request: parent.request }),
    });
  }
  return facts;
};

export const readAdmissionSnapshot = async ({
  db,
  treeId,
  ownerId,
  nowMs,
  callerAgentId,
  expectedGeneration,
  expectedRunId,
  children,
  isPlanApprovalRequired,
}: ReadAdmissionSnapshotParams): Promise<AdmissionSnapshot> => {
  const tree = await getAutoTree({ db, treeId });
  const open = await listOpenAutoDelegations({ db, treeId });
  const spend = await readAutoTreeSpend({ db, treeId });
  const artifacts = await Promise.all(
    referencedArtifactIds({ children }).map(async (id) => {
      const artifactId = brandId<ArtifactId>({ value: id });
      const registered = await getAutoArtifact({ db, artifactId });
      const live = await readAutoArtifactLiveState({ db, artifactId });
      return {
        artifactId: id,
        registered,
        live,
        openWriterRoles: openWriterRolesOf({ open, artifactId: id }),
      };
    }),
  );
  const approvedPlans = await approvedPlansOf({
    db,
    treeId,
    rootAgentId: tree?.rootAgentId ?? null,
  });
  const leadRecord = tree === null ? null : await readLeadPlan({ db, tree });
  const parents = await parentFactsOf({ db, treeId, children });
  const permissions =
    tree === null
      ? LEAD_PERMISSION_PRESETS[DEFAULT_AUTO_LEVEL]
      : await readAdmissionPermissions({ db, treeId });
  const guide = tree === null ? null : await ensureRunGuide({ db, treeId });
  return {
    tree,
    ownerId,
    nowMs,
    callerAgentId,
    expectedGeneration,
    expectedRunId,
    parents,
    approvedPlans,
    leadPlan:
      leadRecord === null
        ? null
        : {
            artifactId: leadRecord.artifactId,
            revision: leadRecord.revision,
            isApproved: leadRecord.approval === 'approved',
          },
    openChildAgentIds: open.map((delegation) => delegation.childAgentId),
    remainingUsd: autoRemainingForGates({ spend }),
    artifacts,
    isPlanApprovalRequired,
    permissions,
    guide,
  };
};
