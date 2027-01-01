import type { AppState } from '../../store/types';
import type { StagePlaceId } from '../../store/slices/shellStage/stagePlaceIds';
import { stagePlaceIdOf } from '../../store/slices/shellStage/stagePlaceIdOf';
import type { StageAddress } from './stageAddress';
import { selectIsGridShown } from './selectIsGridShown';
import { selectStageViewIds } from './selectStageViewIds';
import { stageViewKeyOf } from './stageViewKeyOf';

type Params = {
  readonly state: StageAddress & Pick<AppState, 'shellStageFocus'>;
};

export const selectFocusedPlace = ({ state }: Params): StagePlaceId | null => {
  const key = stageViewKeyOf({ state });
  if (key === null || !selectIsGridShown({ state })) {
    return null;
  }
  const { shellStageFocus: focused } = state;
  return focused !== null && selectStageViewIds({ state }).includes(focused)
    ? focused
    : stagePlaceIdOf({ id: key });
};
