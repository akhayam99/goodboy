import { isAutoBudgetLow } from '@goodboy/core/auto';
import type { AutoTreeId } from '@goodboy/types';
import { formatUsd } from '@goodboy/ui';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { isAutoPausedAtLimit } from '../isAutoPausedAtLimit';
import { nextCapOf } from './nextCapOf';
import { pausedAtLimitTextOf } from './pausedAtLimitTextOf';
import { stillRunningAtLimitTextOf } from './stillRunningAtLimitTextOf';

type Params = {
  readonly view: AutoTreeView;
  readonly isRootLive: boolean;
};

export type LeadBudgetNotice = Readonly<{
  kind: 'near' | 'limit';
  treeId: AutoTreeId;
  capUsd: number;
  raiseToUsd: number;
  lead: string;
  rest: string | null;
}>;

const OVER: ReadonlySet<AutoTreeView['tree']['phase']> = new Set([
  'stopping',
  'stopped',
  'finished',
]);

const RESTING: ReadonlySet<AutoTreeView['tree']['phase']> = new Set(['answering', 'done']);

export const leadBudgetNoticeOf = ({ view, isRootLive }: Params): LeadBudgetNotice | null => {
  const facts = view.budget;
  const phase = view.tree.phase;
  if (facts === null || facts.capUsd === null || facts.remainingUsd === null || OVER.has(phase)) {
    return null;
  }
  const base = {
    treeId: view.tree.id,
    capUsd: facts.capUsd,
    raiseToUsd: nextCapOf({ facts, capUsd: facts.capUsd }),
  };
  const isAtLimit = isAutoPausedAtLimit({ view });
  if (isAtLimit && !isRootLive && !RESTING.has(phase)) {
    return {
      ...base,
      kind: 'limit',
      lead: pausedAtLimitTextOf({ capUsd: facts.capUsd }),
      rest: stillRunningAtLimitTextOf({ view }),
    };
  }
  if (!isAtLimit && !isAutoBudgetLow({ facts })) {
    return null;
  }
  return {
    ...base,
    kind: 'near',
    lead: facts.remainingUsd > 0 ? `${formatUsd(facts.remainingUsd)} left` : 'Nothing left',
    rest: `of ${formatUsd(facts.capUsd)}`,
  };
};
