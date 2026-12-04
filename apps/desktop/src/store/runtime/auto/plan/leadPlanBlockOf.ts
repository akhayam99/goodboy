import { LEAD_PLAN_NONE_TEXT, leadPlanSectionOf, type LeadPlanAgent } from '@goodboy/core/auto';
import type { AutoDelegation, AutoTree, Database } from '@goodboy/db';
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
    return typeof stepId === 'string'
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
  return leadPlanSectionOf({
    artifactId: record.artifactId,
    revision: record.revision,
    approval: record.approval,
    plan: record.plan,
    agents,
  });
};
