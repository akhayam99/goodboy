import type { AppState } from '../../store/types';
import { stagePlaceOfStudio } from '../../store/slices/shellStage/stagePlaceOfStudio';
import type { StageViewId } from '../../store/slices/shellStage/stagePlaceIds';
import { selectIsBoardShown } from './selectIsBoardShown';

type Params = {
  readonly state: Pick<
    AppState,
    'currentSessionId' | 'currentWorkspaceId' | 'openBoardWorkspaceId' | 'appStudio'
  >;
};

export const stageViewKeyOf = ({ state }: Params): StageViewId | null => {
  const placeId = stagePlaceOfStudio({ kind: state.appStudio?.kind ?? null });
  if (placeId !== null) {
    return placeId;
  }
  if (state.currentSessionId !== null) {
    return state.currentSessionId;
  }
  return selectIsBoardShown({ state }) ? '@board' : null;
};
