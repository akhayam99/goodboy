import { formatUsd } from '@goodboy/ui';
import { isAutoBudgetLow } from '@goodboy/core/auto';
import type { AutoTreeId } from '@goodboy/types';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { isAutoTreeActive } from '../autoTreePhases';
import { leadBudgetStepsOf } from './leadBudgetStepsOf';

type Params = {
  readonly view: AutoTreeView;
};

export type LeadBudgetCard = Readonly<{
  treeId: AutoTreeId;
  capUsd: number;
  sentence: string;
  stepsUsd: ReadonlyArray<number>;
}>;

export const leadBudgetCardOf = ({ view }: Params): LeadBudgetCard | null => {
  const facts = view.budget;
  if (facts === null || facts.capUsd === null || facts.remainingUsd === null) {
    return null;
  }
  if (!isAutoTreeActive({ phase: view.tree.phase }) || !isAutoBudgetLow({ facts })) {
    return null;
  }
  return {
    treeId: view.tree.id,
    capUsd: facts.capUsd,
    sentence: `${formatUsd(facts.spentUsd)} spent of ${formatUsd(facts.capUsd)}. ${formatUsd(facts.remainingUsd)} left.`,
    stepsUsd: leadBudgetStepsOf({ capUsd: facts.capUsd }),
  };
};
