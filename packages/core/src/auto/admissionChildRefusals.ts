import type { AutoTree } from '@goodboy/db';
import type {
  AdmissionArtifactFacts,
  AdmissionArtifactRef,
  AdmissionChild,
  AdmissionChildRefusal,
  AdmissionSnapshot,
} from './admission';
import { isAdmissionPlanGateOn } from './isAdmissionPlanGateOn';
import type { AutoRefusalCode } from './refusals';
import { isAutoWriterRole } from './roles';
import { substepRefusal } from './substepAdmission';

type FactsOfParams = {
  readonly snapshot: AdmissionSnapshot;
  readonly artifactId: string;
};

const factsOf = ({ snapshot, artifactId }: FactsOfParams): AdmissionArtifactFacts | null =>
  snapshot.artifacts.find((facts) => facts.artifactId === artifactId) ?? null;

type ArtifactCheckParams = {
  readonly snapshot: AdmissionSnapshot;
  readonly ref: AdmissionArtifactRef;
  readonly tree: AutoTree;
};

type ArtifactCheck = Readonly<{
  code: AutoRefusalCode;
  latestRevision: number | null;
  message?: string;
}>;

const artifactExists = ({ snapshot, ref, tree }: ArtifactCheckParams): ArtifactCheck | null => {
  const facts = factsOf({ snapshot, artifactId: ref.artifactId });
  if (
    facts === null ||
    facts.registered === null ||
    facts.live === null ||
    facts.registered.treeId !== tree.id
  ) {
    return { code: 'artifact_unknown', latestRevision: null };
  }
  if (facts.live.revision !== ref.revision) {
    return { code: 'stale_revision', latestRevision: facts.live.revision };
  }
  return null;
};

type ReviseCheckParams = ArtifactCheckParams & {
  readonly child: AdmissionChild;
  readonly seenChildAgentIds: ReadonlyArray<string>;
  readonly seenRevisedIds: ReadonlyArray<string>;
};

const reviseRefusal = ({
  snapshot,
  ref,
  tree,
  child,
  seenChildAgentIds,
  seenRevisedIds,
}: ReviseCheckParams): ArtifactCheck | null => {
  const missing = artifactExists({ snapshot, ref, tree });
  if (missing !== null) {
    return missing;
  }
  const facts = factsOf({ snapshot, artifactId: ref.artifactId });
  const registered = facts?.registered;
  const live = facts?.live;
  if (registered === null || registered === undefined || live === null || live === undefined) {
    return { code: 'artifact_unknown', latestRevision: null };
  }
  if (registered.ownerRole !== child.role || registered.ownerAgentId !== child.childAgentId) {
    return { code: 'role_mismatch', latestRevision: live.revision };
  }
  if (live.status === 'consumed') {
    return { code: 'artifact_consumed', latestRevision: live.revision };
  }
  if (live.status !== 'active') {
    return { code: 'artifact_discarded', latestRevision: live.revision };
  }
  const isBusy =
    registered.openReviseDelegationId !== null ||
    snapshot.openChildAgentIds.includes(child.childAgentId) ||
    seenChildAgentIds.includes(child.childAgentId) ||
    seenRevisedIds.includes(ref.artifactId);
  if (isBusy) {
    return { code: 'artifact_busy', latestRevision: live.revision };
  }
  return null;
};

type WriterPlanKeyParams = {
  readonly artifactId: string;
  readonly role: string;
};

const writerPlanKeyOf = ({ artifactId, role }: WriterPlanKeyParams): string =>
  `${artifactId}:${role}`;

type InputCheckParams = ArtifactCheckParams & {
  readonly child: AdmissionChild;
  readonly seenWriterPlanKeys: ReadonlyArray<string>;
};

const inputRefusal = ({
  snapshot,
  ref,
  tree,
  child,
  seenWriterPlanKeys,
}: InputCheckParams): ArtifactCheck | null => {
  const missing = artifactExists({ snapshot, ref, tree });
  if (missing !== null) {
    return missing;
  }
  const facts = factsOf({ snapshot, artifactId: ref.artifactId });
  const registered = facts?.registered;
  const live = facts?.live;
  if (registered === null || registered === undefined || live === null || live === undefined) {
    return { code: 'artifact_unknown', latestRevision: null };
  }
  if (registered.openReviseDelegationId !== null) {
    return { code: 'artifact_revising', latestRevision: live.revision };
  }
  if (live.status === 'discarded' || live.status === 'superseded') {
    return { code: 'artifact_discarded', latestRevision: live.revision };
  }
  const isPlanForWriter = registered.kind === 'plan' && isAutoWriterRole({ role: child.role });
  const isTaken =
    (facts?.openWriterRoles ?? []).includes(child.role) ||
    seenWriterPlanKeys.includes(writerPlanKeyOf({ artifactId: ref.artifactId, role: child.role }));
  if (isPlanForWriter && isTaken) {
    return { code: 'artifact_busy', latestRevision: live.revision };
  }
  const isApprovalNeeded =
    isAdmissionPlanGateOn(snapshot) &&
    registered.kind === 'plan' &&
    isAutoWriterRole({ role: child.role });
  const isApproved =
    registered.approvalState === 'approved' && registered.approvedRevision === ref.revision;
  if (isApprovalNeeded && !isApproved) {
    return { code: 'artifact_unapproved', latestRevision: live.revision };
  }
  return null;
};

type PlanMissingParams = {
  readonly snapshot: AdmissionSnapshot;
  readonly child: AdmissionChild;
};

const planMissingRefusal = ({ snapshot, child }: PlanMissingParams): ArtifactCheck | null => {
  const plans = snapshot.approvedPlans ?? [];
  const isWriterStart =
    isAutoWriterRole({ role: child.role }) &&
    child.reviseOf === null &&
    child.isRetry !== true &&
    (child.substep ?? null) === null;
  if (!isWriterStart || plans.length === 0 || !isAdmissionPlanGateOn(snapshot)) {
    return null;
  }
  const isCited = child.inputArtifacts.some((ref) =>
    plans.some((plan) => plan.artifactId === ref.artifactId),
  );
  if (isCited) {
    return null;
  }
  const ids = plans.map((plan) => plan.artifactId).join(', ');
  return {
    code: 'plan_input_missing',
    latestRevision: null,
    message: `Cite the approved plan on this writer: "artifacts":["${plans[0]?.artifactId ?? ''}"]. Approved plans: ${ids}.`,
  };
};

type LeadPlanGateParams = {
  readonly snapshot: AdmissionSnapshot;
  readonly child: AdmissionChild;
};

const leadPlanRefusal = ({ snapshot, child }: LeadPlanGateParams): ArtifactCheck | null => {
  const plan = snapshot.leadPlan ?? null;
  const isStart =
    child.reviseOf === null && child.isRetry !== true && (child.substep ?? null) === null;
  if (
    plan === null ||
    plan.isApproved ||
    !isStart ||
    !isAutoWriterRole({ role: child.role }) ||
    !isAdmissionPlanGateOn(snapshot)
  ) {
    return null;
  }
  return { code: 'artifact_unapproved', latestRevision: plan.revision };
};

export type AdmissionChildRefusalsParams = Readonly<{
  snapshot: AdmissionSnapshot;
  tree: AutoTree;
  children: ReadonlyArray<AdmissionChild>;
}>;

export const admissionChildRefusals = ({
  snapshot,
  tree,
  children,
}: AdmissionChildRefusalsParams): ReadonlyArray<AdmissionChildRefusal> => {
  const refusals: AdmissionChildRefusal[] = [];
  const seenChildAgentIds: string[] = [];
  const seenRevisedIds: string[] = [];
  const seenWriterPlanKeys: string[] = [];
  for (const [slot, child] of children.entries()) {
    const substep = child.substep ?? null;
    if (substep !== null) {
      const code = substepRefusal({
        tree,
        role: child.role,
        substep,
        parents: snapshot.parents ?? [],
      });
      if (code !== null) {
        refusals.push({ slot, code, latestRevision: null });
        continue;
      }
    }
    const found =
      child.reviseOf === null
        ? null
        : reviseRefusal({
            snapshot,
            ref: child.reviseOf,
            tree,
            child,
            seenChildAgentIds,
            seenRevisedIds,
          });
    if (child.reviseOf !== null) {
      seenChildAgentIds.push(child.childAgentId);
      seenRevisedIds.push(child.reviseOf.artifactId);
    }
    const inputFound = child.inputArtifacts
      .map((ref) => inputRefusal({ snapshot, ref, tree, child, seenWriterPlanKeys }))
      .find((check) => check !== null);
    if (isAutoWriterRole({ role: child.role })) {
      seenWriterPlanKeys.push(
        ...child.inputArtifacts.map((ref) =>
          writerPlanKeyOf({ artifactId: ref.artifactId, role: child.role }),
        ),
      );
    }
    const check =
      found ??
      inputFound ??
      leadPlanRefusal({ snapshot, child }) ??
      planMissingRefusal({ snapshot, child });
    if (check !== null) {
      refusals.push({
        slot,
        code: check.code,
        latestRevision: check.latestRevision,
        ...(check.message === undefined ? {} : { message: check.message }),
      });
    }
  }
  return refusals;
};
