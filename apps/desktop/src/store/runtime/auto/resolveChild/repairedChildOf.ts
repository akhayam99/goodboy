import {
  isAutoSubstepRole,
  isAutoWriterRole,
  roleHasCapability,
  type AutoDelegationRole,
  type DelegateChildSpec,
} from '@goodboy/core/auto';
import type { AutoTree } from '@goodboy/db';
import { approvedPlansOf } from '../admission/approvedPlansOf';
import type { AgentVerbContext } from '../verbContext';

export type RepairedChildParams = Readonly<{
  ctx: AgentVerbContext;
  tree: AutoTree;
  child: DelegateChildSpec;
  role: AutoDelegationRole;
  slot: number;
  isRevise: boolean;
  isRetry: boolean;
}>;

export type RepairedChild = Readonly<{
  child: DelegateChildSpec;
  notes: ReadonlyArray<string>;
}>;

export const repairedChildOf = async ({
  ctx,
  tree,
  child,
  role,
  slot,
  isRevise,
  isRetry,
}: RepairedChildParams): Promise<RepairedChild> => {
  const label = `child ${slot + 1}`;
  const notes: string[] = [];
  let repaired = child;
  if (repaired.publish !== null && !roleHasCapability({ role, capability: 'pushBranch' })) {
    repaired = { ...repaired, publish: null };
    notes.push(
      `${label}: "publish" was ignored because the ${role} role cannot push; an implementer or a CI fixer commits work that can be pushed`,
    );
  }
  if (repaired.isMergeAsked && role !== 'scribe') {
    repaired = { ...repaired, isMergeAsked: false };
    notes.push(
      `${label}: "merge" was ignored because only the scribe that opens the pull request merges`,
    );
  }
  if (repaired.forQuestion !== null && !isAutoSubstepRole({ role })) {
    repaired = { ...repaired, forQuestion: null };
    notes.push(
      `${label}: "forQuestion" was ignored because it is for a scout or an investigator, and this child is ${role}`,
    );
  }
  if (repaired.forQuestion !== null && isRevise) {
    repaired = { ...repaired, forQuestion: null };
    notes.push(`${label}: "forQuestion" was ignored because a revise is not a substep`);
  }
  const isWriterStart =
    isAutoWriterRole({ role }) && !isRevise && !isRetry && repaired.forQuestion === null;
  if (isWriterStart && ctx.ports.isPlanApprovalRequired()) {
    const plans = await approvedPlansOf({ db: ctx.db, treeId: tree.id });
    const [only] = plans;
    const isCited = plans.some((plan) => repaired.artifactIds.includes(plan.artifactId));
    if (plans.length === 1 && only !== undefined && !isCited) {
      repaired = { ...repaired, artifactIds: [...repaired.artifactIds, only.artifactId] };
      notes.push(
        `${label}: the approved plan ${only.artifactId} was added to "artifacts" because a writer starts from it`,
      );
    }
  }
  return { child: repaired, notes };
};
