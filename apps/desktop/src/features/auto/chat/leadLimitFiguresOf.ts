import { formatUsd } from '@goodboy/ui';
import type { AutoBudgetFacts } from '@goodboy/core/auto';
import { spentOfLimitTextOf } from './spentOfLimitTextOf';

type Params = {
  readonly facts: AutoBudgetFacts;
  readonly turns: number;
  readonly requestUsd?: number | null;
};

export type LeadLimitFigure = Readonly<{
  key: 'spent' | 'remaining' | 'reserved' | 'request' | 'turns';
  label: string;
  value: string;
}>;

export const leadLimitFiguresOf = ({
  facts,
  turns,
  requestUsd = null,
}: Params): ReadonlyArray<LeadLimitFigure> => {
  const figures: Array<LeadLimitFigure> = [
    { key: 'spent', label: 'Spent so far', value: spentOfLimitTextOf({ facts }) },
  ];
  if (facts.remainingUsd !== null) {
    figures.push({ key: 'remaining', label: 'Left', value: formatUsd(facts.remainingUsd) });
  }
  figures.push({
    key: 'reserved',
    label: 'Reserved for the running turn',
    value: formatUsd(facts.reservedUsd),
  });
  if (requestUsd !== null) {
    figures.push({ key: 'request', label: 'This request', value: formatUsd(requestUsd) });
  }
  if (turns > 0) {
    figures.push({ key: 'turns', label: 'Turns', value: String(turns) });
  }
  return figures;
};
