import type { AppState } from '../../store/types';
import type { StageViewId } from '../../store/slices/shellStage/stagePlaceIds';
import { selectIsBoardShown } from './selectIsBoardShown';

type Params = {
  readonly state: Pick<
    AppState,
    'currentSessionId' | 'currentWorkspaceId' | 'openBoardWorkspaceId'
  >;
};

export const stageViewKeyOf = ({ state }: Params): StageViewId | null => {
  if (state.currentSessionId !== null) {
    return state.currentSessionId;
  }
  return selectIsBoardShown({ state }) ? '@board' : null;
};
