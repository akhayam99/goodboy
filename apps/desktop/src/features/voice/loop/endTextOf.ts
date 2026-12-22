import type { Plan } from '../../commands/plan';

type Params = {
  readonly plan: Plan;
};

export const endTextOf = ({ plan }: Params): string => {
  const total = plan.steps.length;
  const done = plan.steps.filter((step) => step.status === 'done').length;
  const failed = plan.steps.filter((step) => step.status === 'failed').length;
  const skipped = plan.steps.filter((step) => step.status === 'skipped').length;
  if (failed > 0) {
    return `${done} of ${total} steps done, ${failed} failed.`;
  }
  if (skipped > 0) {
    return `${done} of ${total} steps done, ${skipped} skipped.`;
  }
  return total === 1 ? 'Done.' : `Done, ${total} steps.`;
};
