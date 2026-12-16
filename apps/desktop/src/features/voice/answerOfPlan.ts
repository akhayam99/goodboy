import type { Answer } from '../commands/answer';
import type { Plan } from '../commands/plan';

type Params = {
  readonly plan: Plan;
};

export type PlanAnswer = {
  readonly answer: Answer;
  readonly stepIndex: number;
};

export const answerOfPlan = ({ plan }: Params): PlanAnswer | null => {
  for (const step of [...plan.steps].reverse()) {
    const outcome = step.outcome;
    if (
      step.status === 'done' &&
      outcome !== null &&
      outcome.isOk &&
      outcome.answer !== undefined
    ) {
      return { answer: outcome.answer, stepIndex: step.index };
    }
  }
  return null;
};
