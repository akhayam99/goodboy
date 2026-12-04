import type { LeadPlan } from '@goodboy/core/auto';
import type { ImplementationCluster } from '@goodboy/types';

export type ClustersOfParams = Readonly<{
  plan: LeadPlan;
}>;

export const clustersOf = ({ plan }: ClustersOfParams): ReadonlyArray<ImplementationCluster> =>
  plan.steps.map((step) => ({
    id: step.id,
    title: step.title,
    instructions: step.task,
    ...(step.after.length === 0 ? {} : { after: step.after }),
  }));
