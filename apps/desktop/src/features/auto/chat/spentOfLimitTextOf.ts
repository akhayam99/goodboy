import { formatUsd } from '@goodboy/ui';
import type { AutoBudgetFacts } from '@goodboy/core/auto';

type Params = {
  readonly facts: AutoBudgetFacts;
};

export const spentOfLimitTextOf = ({ facts }: Params): string =>
  facts.capUsd === null
    ? formatUsd(facts.spentUsd)
    : `${formatUsd(facts.spentUsd)} of ${formatUsd(facts.capUsd)}`;
