import type { Plan } from '../../commands/plan';
import { endTextOf } from './endTextOf';

type Params = {
  readonly plan: Plan | null;
};

const NOTHING_DONE = "That didn't work. Ask again in other words.";
const PART_DONE = "The rest didn't work. Ask for it again.";

export const missedLineOf = ({ plan }: Params): string => {
  if (plan === null) {
    return NOTHING_DONE;
  }
  return plan.steps.some((step) => step.status === 'done') ? PART_DONE : endTextOf({ plan });
};
