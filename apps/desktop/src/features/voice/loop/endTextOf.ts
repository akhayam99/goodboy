import type { Plan } from '../../commands/plan';
import { unquotedOf } from '../../commands/unquotedOf';
import { stepsEndOf } from './stepsEndOf';

type Params = {
  readonly plan: Plan;
};

export const endTextOf = ({ plan }: Params): string =>
  stepsEndOf({
    steps: plan.steps.map((step) => ({
      status: step.status,
      text: unquotedOf({ text: step.describe ?? step.commandId, quoted: step.quoted }),
    })),
  });
