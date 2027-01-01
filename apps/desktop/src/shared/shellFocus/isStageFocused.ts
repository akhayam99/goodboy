import type { AppState } from '../../store/types';
import { focusedShellPanelOf } from '../../store/slices/drawer/focusedShellPanelOf';
import { selectIsGridShown } from '../navigation/selectIsGridShown';

type Params = {
  readonly state: AppState;
};

export const isStageFocused = ({ state }: Params): boolean =>
  state.appStudio === null &&
  selectIsGridShown({ state }) &&
  focusedShellPanelOf({ state }) === null;
