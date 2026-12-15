import type { Plan } from '../commands/plan';

type Params = {
  readonly plan: Plan;
};

type CountParams = {
  readonly count: number;
};

const stepsWord = ({ count }: CountParams): string => (count === 1 ? 'step' : 'steps');

export const planProgressOf = ({ plan }: Params): string => {
  const total = plan.steps.length;
  const failedAt = plan.steps.findIndex(
    (step) =>
      step.status === 'failed' || (plan.status === 'cancelled' && step.status === 'skipped'),
  );
  if (plan.status === 'failed' || plan.status === 'cancelled') {
    return failedAt === -1 ? 'Stopped' : `Stopped at step ${failedAt + 1}`;
  }
  if (plan.steps.some((step) => step.status === 'undone')) {
    return 'Undone';
  }
  if (plan.status === 'done') {
    return `${total} ${stepsWord({ count: total })} done`;
  }
  if (plan.status === 'needs') {
    return '';
  }
  const runningAt = plan.steps.findIndex((step) => step.status === 'running');
  if (runningAt === -1 && plan.steps.every((step) => step.status === 'waiting')) {
    return `${total} ${stepsWord({ count: total })}`;
  }
  const at =
    runningAt === -1 ? plan.steps.filter((step) => step.status === 'done').length : runningAt;
  return `Step ${Math.min(at + 1, total)} of ${total}`;
};
