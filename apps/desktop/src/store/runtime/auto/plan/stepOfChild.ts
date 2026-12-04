import { leadPlanIdsOf } from '@goodboy/core/auto';
import type { AutoTree } from '@goodboy/db';
import type { AgentVerbContext } from '../verbContext';
import { readLeadPlan } from './readLeadPlan';

export type StepOfChildParams = Readonly<{
  ctx: AgentVerbContext;
  tree: AutoTree;
  step: string | null;
  artifactIds: ReadonlyArray<string>;
  isRetry: boolean;
}>;

export type StepOfChildOutcome =
  | Readonly<{
      kind: 'ok';
      line: string | null;
      planRevision: number | null;
      planChange: string | null;
    }>
  | Readonly<{ kind: 'refused'; message: string }>;

export const stepOfChild = async ({
  ctx,
  tree,
  step,
  artifactIds,
  isRetry,
}: StepOfChildParams): Promise<StepOfChildOutcome> => {
  const record = await readLeadPlan({ db: ctx.db, tree });
  if (record !== null && artifactIds.includes(record.artifactId)) {
    return {
      kind: 'refused',
      message: `${record.artifactId} is your plan. Cite the step with "step", not the plan in "artifacts". Nothing was started`,
    };
  }
  if (step === null) {
    return { kind: 'ok', line: null, planRevision: null, planChange: null };
  }
  const found = record?.plan.steps.find((candidate) => candidate.id === step);
  if (record === null || found === undefined) {
    if (isRetry) {
      return { kind: 'ok', line: null, planRevision: null, planChange: null };
    }
    const known = record === null ? [] : leadPlanIdsOf({ steps: record.plan.steps });
    return {
      kind: 'refused',
      message:
        record === null
          ? `"step":"${step}" names a step, and you have no plan. Write the plan first, or drop "step". Nothing was started`
          : `"step":"${step}" is not a step of your plan ${record.artifactId} v${record.revision}. Its steps are ${known.join(', ')}. Add the step with a plan patch first, or use one of these. Nothing was started`,
    };
  }
  return {
    kind: 'ok',
    line: `${found.id} of the plan, "${found.title}". The whole plan is the Lead's: do only this step.`,
    planRevision: record.revision,
    planChange: record.lastChange,
  };
};
