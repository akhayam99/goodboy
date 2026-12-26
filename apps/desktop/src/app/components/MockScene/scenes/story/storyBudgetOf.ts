import { autoBudgetOf, autoTreeSpendOf, type AutoBudgetFacts } from '@goodboy/core/auto';
import type { AutoDelegation } from '@goodboy/db';

type Params = {
  readonly delegations: ReadonlyArray<AutoDelegation>;
};

const CAP_USD = 10;
const LEAD_USD = 0.06;
const AGENT_USD = 0.21;

export const storyBudgetOf = ({ delegations }: Params): AutoBudgetFacts | null => {
  const settled = delegations.filter(({ state }) => state === 'settled').length;
  return autoBudgetOf({
    spend: autoTreeSpendOf({
      capUsd: CAP_USD,
      settledUsd: LEAD_USD + settled * AGENT_USD,
      liveUsd: 0,
      reservedUsd: 0,
      estimatedUsd: 0,
    }),
  });
};
