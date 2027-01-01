import { useShortcut } from '../../../shared/keyboard/useShortcut';
import { useAppStore } from '../../../store';
import { selectFocusedPlace } from '../../../shared/navigation/selectFocusedPlace';
import { selectIsGridShown } from '../../../shared/navigation/selectIsGridShown';
import { selectStageViewTree } from '../../../shared/navigation/selectStageViewTree';
import { focusStageCell } from '../../../shared/shellFocus/focusStageCell';
import { selectStagedFocus } from '../../../shared/shellFocus/selectStagedFocus';
import { stageCellsOf } from '../../../shared/shellFocus/stageCellsOf';

type StepParams = {
  readonly step: number;
};

const stepFocus = ({ step }: StepParams): void => {
  const state = useAppStore.getState();
  if (!selectIsGridShown({ state })) {
    return;
  }
  const cells = stageCellsOf({ tree: selectStageViewTree({ state }) });
  const focused =
    selectStagedFocus({ state }) ?? selectFocusedPlace({ state }) ?? state.currentSessionId;
  const at = cells.findIndex((cell) => cell.id === focused);
  const next = cells[(at + step + cells.length) % cells.length];
  if (at >= 0 && next !== undefined) {
    focusStageCell({ cell: next });
  }
};

export const useStageShortcuts = (): void => {
  useShortcut('stage.focusPrevious', () => stepFocus({ step: -1 }));
  useShortcut('stage.focusNext', () => stepFocus({ step: 1 }));
};
