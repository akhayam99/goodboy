import { actionButtonStateOf, type ActionButtonState } from '../actions/actionButtonStateOf';
import type { BranchPrimary } from './branchPrimary';
import type { BranchControls } from './hooks/useBranchControls';

type Params = {
  readonly action: BranchPrimary;
  readonly controls: Pick<BranchControls, 'controlsOf' | 'rebaseWork'>;
  readonly isPushBusy?: boolean;
};

const REBASE_IDS: ReadonlySet<string> = new Set(['diff.rebase', 'diff.resolveConflicts']);

export const branchVerbStateOf = ({
  action,
  controls,
  isPushBusy = false,
}: Params): ActionButtonState => {
  const rebaseWork = REBASE_IDS.has(action.actionId) ? controls.rebaseWork : null;
  return actionButtonStateOf({
    controls: rebaseWork === null ? controls.controlsOf(action) : null,
    actionId: action.actionId,
    label: rebaseWork?.label ?? action.label,
    pendingLabel: action.pendingLabel,
    isBusy: action.isBusy || isPushBusy || rebaseWork !== null,
  });
};
