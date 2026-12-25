import type { Plan, StepStatus } from '../commands/plan';
import { coveredIndexesOf } from './coveredIndexesOf';

const MAX_ROWS = 4;

export type CardStep = {
  readonly index: number;
  readonly status: StepStatus;
  readonly text: string;
};

export type CardSteps = {
  readonly rows: ReadonlyArray<CardStep>;
  readonly more: number;
};

type Params = {
  readonly plan: Plan;
};

type LabelParams = {
  readonly commandId: string;
};

const plainLabelOf = ({ commandId }: LabelParams): string => {
  const words = [...commandId.split('.')]
    .reverse()
    .join(' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase();
  return `${words.charAt(0).toUpperCase()}${words.slice(1)}`;
};

export const cardStepsOf = ({ plan }: Params): CardSteps => {
  if (plan.steps.length < 2) {
    return { rows: [], more: 0 };
  }
  const covered = coveredIndexesOf({ plan });
  const steps = plan.steps.filter((step) => !covered.includes(step.index));
  const now = steps.findIndex(
    (step) => step.status === 'needs' || step.status === 'running' || step.status === 'waiting',
  );
  const last = steps.length - MAX_ROWS;
  const from = Math.max(0, Math.min(now - 1, last));
  const rows = steps.slice(from, from + MAX_ROWS).map((step) => ({
    index: step.index,
    status: step.status,
    text: step.describe ?? plainLabelOf({ commandId: step.commandId }),
  }));
  return { rows, more: steps.length - from - rows.length };
};
