import type { AutoTreeId } from '@goodboy/types';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { isAutoPausedAtLimit } from '../isAutoPausedAtLimit';
import { nextCapOf } from './nextCapOf';
import { stillRunningAtLimitTextOf } from './stillRunningAtLimitTextOf';

type Params = {
  readonly view: AutoTreeView;
  readonly isRootLive: boolean;
};

export type LeadBudgetNotice = Readonly<{
  treeId: AutoTreeId;
  capUsd: number;
  raiseToUsd: number;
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
  const isAtLimit = isAutoPausedAtLimit({ view }) && !isRootLive && !RESTING.has(phase);
  return !isAtLimit
    ? null
    : {
        treeId: view.tree.id,
        capUsd: facts.capUsd,
        raiseToUsd: nextCapOf({ facts, capUsd: facts.capUsd }),
        rest: stillRunningAtLimitTextOf({ view }),
      };
};
