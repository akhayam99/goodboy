import type { AppState } from '../../store/types';
import { focusedShellPanelOf } from '../../store/slices/drawer/focusedShellPanelOf';
import { stagePlaceOfStudio } from '../../store/slices/shellStage/stagePlaceOfStudio';
import { selectIsGridShown } from '../navigation/selectIsGridShown';

type Params = {
  readonly state: AppState;
};

export const isStageFocused = ({ state }: Params): boolean =>
  (state.appStudio === null || stagePlaceOfStudio({ kind: state.appStudio.kind }) !== null) &&
  selectIsGridShown({ state }) &&
  focusedShellPanelOf({ state }) === null;
