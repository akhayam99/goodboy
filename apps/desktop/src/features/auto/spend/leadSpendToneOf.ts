import { isAutoBudgetLow, type AutoBudgetFacts } from '@goodboy/core/auto';

type Params = {
  readonly facts: AutoBudgetFacts;
};

export const leadSpendToneOf = ({ facts }: Params): 'warning' | 'danger' | null => {
  if (facts.remainingUsd !== null && Math.round(facts.remainingUsd * 100) <= 0) {
    return 'danger';
  }
  return isAutoBudgetLow({ facts }) ? 'warning' : null;
};
