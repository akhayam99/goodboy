import type { AutoDelegation } from '@goodboy/db';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { tracePlanOf } from '../../auto/chat/trace/tracePlanOf';
import { traceStepOf } from '../../auto/chat/trace/traceStepOf';
import { groupedBy } from './groupedBy';
import type { WorkAgent, WorkStep } from './workTypes';

type PlanParams = {
  readonly view: AutoTreeView;
};

export type WorkPlan = Readonly<{
  steps: ReadonlyArray<Readonly<{ label: string; title: string }>>;
  labelByDelegationId: ReadonlyMap<string, string>;
}>;

type LabelParams = {
  readonly delegation: AutoDelegation;
};

type Params = {
  readonly plan: WorkPlan | null;
  readonly agents: ReadonlyArray<WorkAgent>;
  readonly isWholePlanShown: boolean;
};

type StepParams = {
  readonly agent: WorkAgent;
};

export type StepsAndRest = Readonly<{
  steps: ReadonlyArray<WorkStep>;
  rest: ReadonlyArray<WorkAgent>;
}>;

export const workPlanOf = ({ view }: PlanParams): WorkPlan | null => {
  const plan = tracePlanOf({ view });
  if (plan === null) {
    return null;
  }
  const labelOf = ({ delegation }: LabelParams): ReadonlyArray<readonly [string, string]> => {
    const step = traceStepOf({ delegation });
    return step === null ? [] : [[delegation.id, step.label]];
  };
  return {
    steps: [
      ...plan.steps.map(({ step, title }) => ({ label: step.label, title })),
      ...plan.dropped.map(({ id, title }) => ({ label: id, title })),
    ],
    labelByDelegationId: new Map(view.delegations.flatMap((delegation) => labelOf({ delegation }))),
  };
};

export const workStepsOf = ({ plan, agents, isWholePlanShown }: Params): StepsAndRest => {
  if (plan === null) {
    return { steps: [], rest: agents };
  }
  const labelOf = ({ agent }: StepParams): string | null => {
    const ids = [
      agent.row.delegationId,
      ...agent.row.story.tries.map((attempt) => attempt.delegationId),
    ];
    return (
      ids.flatMap((id) => (id === null ? [] : (plan.labelByDelegationId.get(id) ?? [])))[0] ?? null
    );
  };
  const byLabel = groupedBy({ items: agents, keyOf: ({ item }) => labelOf({ agent: item }) });
  const known = new Set(plan.steps.map(({ label }) => label));
  return {
    steps: plan.steps.flatMap(({ label, title }): ReadonlyArray<WorkStep> => {
      const own = byLabel.get(label) ?? [];
      return own.length === 0 && !isWholePlanShown
        ? []
        : [{ key: `step:${label}`, label, title, agents: own }];
    }),
    rest: agents.filter((agent) => {
      const label = labelOf({ agent });
      return label === null || !known.has(label);
    }),
  };
};
