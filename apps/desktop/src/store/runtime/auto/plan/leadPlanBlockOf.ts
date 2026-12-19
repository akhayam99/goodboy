import {
  LEAD_PLAN_NONE_TEXT,
  leadPlanSectionOf,
  levelGateOf,
  type LeadPlanAgent,
} from '@goodboy/core/auto';
import type { AutoDelegation, AutoTree, Database } from '@goodboy/db';
import { readAdmissionPermissions } from '../admission/readAdmissionPermissions';
import { readLeadPlan } from './readLeadPlan';

export type LeadPlanBlockOfParams = Readonly<{
  db: Database;
  tree: Pick<AutoTree, 'id' | 'rootAgentId'>;
  delegations: ReadonlyArray<AutoDelegation>;
}>;

export const leadPlanBlockOf = async ({
  db,
  tree,
  delegations,
}: LeadPlanBlockOfParams): Promise<string> => {
  const record = await readLeadPlan({ db, tree });
  if (record === null) {
    return LEAD_PLAN_NONE_TEXT;
  }
  const agents = delegations.flatMap((delegation): ReadonlyArray<LeadPlanAgent> => {
    const stepId = delegation.request['step'];
    const isOfPlan = typeof delegation.request['planRevision'] === 'number';
    return typeof stepId === 'string' && isOfPlan
      ? [
          {
            stepId,
            delegationId: delegation.id,
            role: delegation.role,
            state: delegation.state,
            outcome: delegation.outcome,
          },
        ]
      : [];
  });
  const { level } = await readAdmissionPermissions({ db, treeId: tree.id });
  return leadPlanSectionOf({
    artifactId: record.artifactId,
    revision: record.revision,
    approval: record.approval,
    isApprovalAsked:
      levelGateOf({ level, decision: { kind: 'permission', action: 'approvePlan' } }) === 'ask',
    plan: record.plan,
    agents,
  });
};
