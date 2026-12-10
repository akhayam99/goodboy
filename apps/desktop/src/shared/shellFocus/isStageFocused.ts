import type { AppState } from '../../store/types';
import { focusedShellPanelOf } from '../../store/slices/drawer/focusedShellPanelOf';
import { selectStageSessionIds } from '../../store/slices/shellStage/selectStageSessionIds';

type Params = {
  readonly state: AppState;
};

export const isStageFocused = ({ state }: Params): boolean =>
  state.appStudio === null &&
  selectStageSessionIds({ state }).length > 1 &&
  focusedShellPanelOf({ state }) === null;
