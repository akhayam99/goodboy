import { formatUsd } from '@goodboy/ui';
import type { AutoBudgetFacts } from '@goodboy/core/auto';

type Params = {
  readonly facts: AutoBudgetFacts;
  readonly turns: number;
};

export type LeadLimitFigure = Readonly<{
  key: 'counted' | 'reserved' | 'turns';
  label: string;
  value: string;
}>;

export const leadLimitFiguresOf = ({ facts, turns }: Params): ReadonlyArray<LeadLimitFigure> => {
  const figures: Array<LeadLimitFigure> = [
    { key: 'counted', label: 'Counted to limit', value: formatUsd(facts.spentUsd) },
    { key: 'reserved', label: 'Reserved', value: formatUsd(facts.reservedUsd) },
  ];
  if (turns === 0) {
    return figures;
  }
  return [...figures, { key: 'turns', label: 'Turns', value: String(turns) }];
};
