import { AUTO_TURN_CEILING_USD, autoBudgetUsedUsd, type AutoBudgetFacts } from '@goodboy/core/auto';
import { leadBudgetStepsOf } from './leadBudgetStepsOf';
import { raisedCapTotalOf } from './raisedCapTotalOf';

type Params = {
  readonly facts: AutoBudgetFacts;
  readonly capUsd: number;
};

export const nextCapOf = ({ facts, capUsd }: Params): number => {
  const [stepUsd = capUsd] = leadBudgetStepsOf({ capUsd });
  const overUsd = Math.max(0, autoBudgetUsedUsd({ facts }) + AUTO_TURN_CEILING_USD - capUsd);
  const stepCount = stepUsd > 0 ? Math.floor(overUsd / stepUsd) + 1 : 1;
  return raisedCapTotalOf({ capUsd, stepUsd: stepUsd * stepCount });
};
